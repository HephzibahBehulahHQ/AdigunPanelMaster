/* Read-only native UI paint/accessibility snapshot. This observes the original
   Microui command buffer; it never invokes menu callbacks or changes the model. */
#include <emscripten/emscripten.h>
#include <stdlib.h>
#include "origami.h"
#include "cJSON.h"
#include "main.h"
#include "workspace.h"
#include <stdio.h>

extern const char *pm_uuid_for_surface(Surface*);
static unsigned workspace_updates,raw_presses,scoped_presses;
static int workspace_state;
static cJSON *press_trace;
void pm_native_workspace_input_tick(OG_Viewport *v,int state){
    workspace_updates++;workspace_state=state;
    int raw=IsMouseButtonPressed(MOUSE_BUTTON_LEFT),scoped=OG_IsMouseButtonPressed(v,MOUSE_BUTTON_LEFT);
    raw_presses+=raw?1:0;scoped_presses+=scoped?1:0;
    if(!raw)return;
    if(!press_trace)press_trace=cJSON_CreateArray();
    if(cJSON_GetArraySize(press_trace)>=8)cJSON_DeleteItemFromArray(press_trace,0);
    cJSON *row=cJSON_CreateObject();cJSON_AddItemToArray(press_trace,row);
    Vector2 world=OG_GetMouseViewportPosition(v);Surface *hit=activeTree?GetSurfaceAt(world,activeTree):NULL;
    cJSON_AddBoolToObject(row,"scoped",scoped);cJSON_AddNumberToObject(row,"workspace_state",state);cJSON_AddNumberToObject(row,"og_state",OG.state);cJSON_AddBoolToObject(row,"switched",OG.viewportJustSwitched);
    cJSON_AddStringToObject(row,"focus",OG.viewports.tail?OG.viewports.tail->title:"");
    cJSON_AddNumberToObject(row,"world_x",world.x);cJSON_AddNumberToObject(row,"world_y",world.y);
    cJSON_AddBoolToObject(row,"ctrl",IsKeyDown(KEY_LEFT_CONTROL));cJSON_AddBoolToObject(row,"middle",IsMouseButtonDown(MOUSE_BUTTON_MIDDLE));
    cJSON_AddStringToObject(row,"hit",hit?hit->name:"");cJSON_AddStringToObject(row,"hit_uuid",hit&&!IsSurfaceBase(hit)?pm_uuid_for_surface(hit):"");
}


EMSCRIPTEN_KEEPALIVE const char *pm_native_ui_snapshot(void) {
    static char *output;free(output);output=NULL;
    cJSON *root=cJSON_CreateObject();cJSON_AddStringToObject(root,"kind","adigun-native-ui-observation");
    cJSON_AddStringToObject(root,"active_viewport",OG.viewports.tail?OG.viewports.tail->title:"");
    cJSON_AddBoolToObject(root,"viewport_just_switched",OG.viewportJustSwitched);
    cJSON_AddNumberToObject(root,"workspace_updates",workspace_updates);cJSON_AddNumberToObject(root,"raw_presses",raw_presses);cJSON_AddNumberToObject(root,"scoped_presses",scoped_presses);cJSON_AddNumberToObject(root,"workspace_state",workspace_state);
    cJSON_AddBoolToObject(root,"left_down",IsMouseButtonDown(MOUSE_BUTTON_LEFT));cJSON_AddBoolToObject(root,"ctrl_down",IsKeyDown(KEY_LEFT_CONTROL));cJSON_AddBoolToObject(root,"middle_down",IsMouseButtonDown(MOUSE_BUTTON_MIDDLE));
    cJSON_AddItemToObject(root,"press_trace",press_trace?cJSON_Duplicate(press_trace,1):cJSON_CreateArray());
    const char *names[]={"ContextMenu","InputDialog","Workspace_SidePanel","Workspace_TreeView"};
    cJSON *views=cJSON_AddArrayToObject(root,"viewports");
    for(unsigned i=0;i<sizeof(names)/sizeof(names[0]);i++){
        OG_Viewport *v=OG_GetViewportByName((char*)names[i]);if(!v)continue;
        cJSON *view=cJSON_CreateObject();cJSON_AddItemToArray(views,view);cJSON_AddStringToObject(view,"name",names[i]);cJSON_AddBoolToObject(view,"hidden",v->hidden);
        cJSON_AddNumberToObject(view,"x",v->pos.x);cJSON_AddNumberToObject(view,"y",v->pos.y);cJSON_AddNumberToObject(view,"width",v->size.width);cJSON_AddNumberToObject(view,"height",-v->size.height+(v->noTitleBar?0:OG_VIEWPORT_TITLE_H));
        cJSON_AddStringToObject(view,"header",v->header?v->header:"");
        cJSON *texts=cJSON_AddArrayToObject(view,"texts");if(v->hidden)continue;
        float x=v->pos.x+1,y=v->pos.y+(v->noTitleBar?0:OG_VIEWPORT_TITLE_H);
        mu_Command *command=NULL;int count=0;
        while(mu_next_command(&v->ctx,&command)&&count<512){
            if(command->type!=MU_COMMAND_TEXT)continue;
            const char *text=command->text.str;Vector2 size=MeasureTextEx(*(Font*)command->text.font,text,OG.defaultFontSize,2);
            cJSON *row=cJSON_CreateObject();cJSON_AddItemToArray(texts,row);cJSON_AddStringToObject(row,"text",text);cJSON_AddNumberToObject(row,"x",x+command->text.pos.x);cJSON_AddNumberToObject(row,"y",y+command->text.pos.y);cJSON_AddNumberToObject(row,"width",size.x);cJSON_AddNumberToObject(row,"height",size.y);count++;
        }
        cJSON *input=cJSON_AddObjectToObject(view,"last_control_rect");cJSON_AddNumberToObject(input,"x",x+v->ctx.last_rect.x);cJSON_AddNumberToObject(input,"y",y+v->ctx.last_rect.y);cJSON_AddNumberToObject(input,"width",v->ctx.last_rect.w);cJSON_AddNumberToObject(input,"height",v->ctx.last_rect.h);
    }
    output=cJSON_PrintUnformatted(root);cJSON_Delete(root);return output;
}

/* Full original native tree fields (not just display geometry); intended for
   layout-only template review, with document/media presence recorded as blockers. */
extern char *AdigunSerializeLayoutContext(void);
EMSCRIPTEN_KEEPALIVE const char *pm_native_layout_context(void) {
    static char *output;free(output);output=AdigunSerializeLayoutContext();return output;
}

/* The wide host's layout header has no controls. Keep it from consuming the
   first drawing press while preserving genuine floating/modal native focus. */
void pm_native_interaction_tick(void) {
    OG_Viewport *root=OG_GetViewportByName("Workspace"),*main=OG_GetViewportByName("Workspace_Main");
    if(!root||!main||main->hidden||OG.modalViewport||OG.viewports.tail!=root)return;
    if(IsMouseButtonDown(MOUSE_BUTTON_LEFT)||IsMouseButtonDown(MOUSE_BUTTON_RIGHT)||IsMouseButtonDown(MOUSE_BUTTON_MIDDLE))return;
    OG_SetViewportOnTop(main);
}
