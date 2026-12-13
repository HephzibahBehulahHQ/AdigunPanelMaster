/* Native pages and title blocks: original CAD data remains authoritative. */
#include <emscripten/emscripten.h>
#include <math.h>
#include <stdlib.h>
#include <stdio.h>
#include <string.h>
#include "main.h"
#include "documentation.h"
#include "titleblock.h"
#include "saver.h"
#include "cJSON.h"
static int text_ok(const char *s){return s&&strlen(s)<=8192;}
static int position(double x,double y){return isfinite(x)&&isfinite(y)&&fabs(x)<=100000&&fabs(y)<=100000;}
static Page *page_at(int index){if(index<0||index>=mainDocument.pagesQ)return NULL;Page *p=mainDocument.pages;while(index--&&p)p=p->next;return p;}
static PageEntity *entity_at(Page *p,int index){if(!p||index<0||index>=p->entitiesQ)return NULL;PageEntity *e=p->entities;while(index--&&e)e=e->next;return e;}
EMSCRIPTEN_KEEPALIVE int pm_document_new_page(const char *name){
 if(!activeTree||!text_ok(name)||!*name||mainDocument.pagesQ>=200)return 0;
 for(Page *p=mainDocument.pages;p;p=p->next)if(!strcmp(p->name,name))return 0;
 Page *p=NewPage(&mainDocument,(char*)name);if(!p)return 0;p->drawFrame=true;return 1;
}
EMSCRIPTEN_KEEPALIVE int pm_document_select_page(int index){Page *p=page_at(index);if(!p)return 0;SelectPage(p);return 1;}
EMSCRIPTEN_KEEPALIVE int pm_document_add_view(int tree_index,double scale,double x,double y){
 Page *p=mainDocument.selectedPage;if(!p||p->entitiesQ>=2048||tree_index<0||tree_index>=treeListQ||!isfinite(scale)||scale<.0001||scale>100||!position(x,y))return 0;
 PageEntitySurface *v=AddSurfaceEntity(p,&treeList[tree_index]->baseSurface);if(!v)return 0;v->scale=scale;v->entity->pos=(Vector2){x,y};v->flags=PESF_DRAW_SKINS|PESF_DRAW_LABELS|PESF_DRAW_ANNOTATIONS;SelectEntity(v->entity);return 1;
}
EMSCRIPTEN_KEEPALIVE int pm_document_add_text(const char *text,double x,double y,double size){
 Page *p=mainDocument.selectedPage;if(!p||p->entitiesQ>=2048||!text_ok(text)||!position(x,y)||!isfinite(size)||size<=0||size>1000)return 0;
 PageEntityText *e=AddTextEntity(p,(char*)text);if(!e)return 0;e->fontSize=size;e->entity->pos=(Vector2){x,y};SelectEntity(e->entity);return 1;
}
EMSCRIPTEN_KEEPALIVE int pm_document_add_titleblock(const char *project,const char *revision){
 Page *p=mainDocument.selectedPage;if(!p||p->entitiesQ>=2048||titleBlocksQ>=TITLEBLOCKS_Q||!text_ok(project)||!text_ok(revision))return 0;
 TitleBlock *tb=NewTitleBlock(&(Vector2){180,32});if(!tb)return 0;TitleBlockRect *left[1];TitleBlockRect *right=tb->rects;AddTitleBlockDivisions(right,1,1,left);
 SetTitleBlockLabel(left[0],"Project");SetTitleBlockLabel(right,"Revision");free(left[0]->content);free(right->content);left[0]->content=strdup(project);right->content=strdup(revision);left[0]->textSize=right->textSize=4;
 char cwd[OG_PATH_MAX],file[64];snprintf(cwd,sizeof(cwd),"%s",GetWorkingDirectory());if(!DirectoryExists("/panelmaster/document-titleblocks"))MakeDirectory("/panelmaster/document-titleblocks");if(!ChangeDirectory("/panelmaster/document-titleblocks")){FreeTitleBlock(tb);return 0;}
 TitleBlock *old=activeTitleBlock;activeTitleBlock=tb;snprintf(file,sizeof(file),"AdigunTitleBlock_%d.mwi",titleBlocksQ);int saved=SaveTitleBlock(file,NULL)&&FileExists(file);ChangeDirectory(cwd);activeTitleBlock=old;if(!saved){FreeTitleBlock(tb);return 0;}
 titleBlocks[titleBlocksQ++]=tb;activeTitleBlock=tb;PageEntityTitleBlock *e=AddTitleBlockEntity(p,tb);if(!e)return 0;e->entity->pos=(Vector2){mainDocument.width/2.0f-10-tb->size.x/2,mainDocument.height/2.0f-10-tb->size.y/2};SelectEntity(e->entity);return 1;
}
EMSCRIPTEN_KEEPALIVE int pm_document_set_field(int block_index,int rect_index,const char *text){
 if(block_index<0||block_index>=titleBlocksQ||rect_index<0||!text_ok(text))return 0;TitleBlockRect *r=titleBlocks[block_index]->rects;while(rect_index--&&r)r=r->next;if(!r)return 0;char *copy=strdup(text);if(!copy)return 0;free(r->content);r->content=copy;return 1;
}
EMSCRIPTEN_KEEPALIVE int pm_document_move_entity(int page_index,int entity_index,double x,double y,double scale){
 PageEntity *e=entity_at(page_at(page_index),entity_index);if(!e||!position(x,y)||!isfinite(scale)||scale<.0001||scale>100)return 0;e->pos=(Vector2){x,y};if(e->type==PAGE_ENTITY_SURFACE)e->surface->scale=scale;return 1;
}
EMSCRIPTEN_KEEPALIVE int pm_document_delete_entity(int page_index,int entity_index){PageEntity *e=entity_at(page_at(page_index),entity_index);if(!e)return 0;DeleteEntity(e);return 1;}
EMSCRIPTEN_KEEPALIVE int pm_document_export_pdf(void){if(mainDocument.pagesQ<1)return 0;return SaveMainDoc("/panelmaster/document.pdf",NULL)&&FileExists("/panelmaster/document.pdf");}
EMSCRIPTEN_KEEPALIVE const char *pm_document_state(void){
 static char *out;free(out);out=NULL;cJSON *root=cJSON_CreateObject();cJSON_AddStringToObject(root,"kind","adigun-native-document");cJSON_AddNumberToObject(root,"width_mm",mainDocument.width);cJSON_AddNumberToObject(root,"height_mm",mainDocument.height);cJSON *pages=cJSON_AddArrayToObject(root,"pages"),*blocks=cJSON_AddArrayToObject(root,"title_blocks"),*trees=cJSON_AddArrayToObject(root,"views");
 for(int i=0;i<treeListQ;i++)cJSON_AddItemToArray(trees,cJSON_CreateString(treeList[i]->baseSurface.name));
 int pi=0,selected=-1;for(Page *p=mainDocument.pages;p;p=p->next,pi++){if(p==mainDocument.selectedPage)selected=pi;cJSON *row=cJSON_CreateObject();cJSON_AddItemToArray(pages,row);cJSON_AddStringToObject(row,"name",p->name);cJSON *entities=cJSON_AddArrayToObject(row,"entities");for(PageEntity *e=p->entities;e;e=e->next){cJSON *r=cJSON_CreateObject();cJSON_AddItemToArray(entities,r);cJSON_AddNumberToObject(r,"type",e->type);cJSON_AddStringToObject(r,"name",e->name);cJSON_AddNumberToObject(r,"x_mm",e->pos.x);cJSON_AddNumberToObject(r,"y_mm",e->pos.y);if(e->type==PAGE_ENTITY_SURFACE){cJSON_AddStringToObject(r,"surface",e->surface->surface->name);cJSON_AddNumberToObject(r,"scale",e->surface->scale);float w=e->surface->surface->size.x*e->surface->scale,h=e->surface->surface->size.y*e->surface->scale;cJSON *bounds=cJSON_AddObjectToObject(r,"hit_bounds");cJSON_AddNumberToObject(bounds,"left",e->pos.x-w/2);cJSON_AddNumberToObject(bounds,"top",e->pos.y-h/2);cJSON_AddNumberToObject(bounds,"width",w);cJSON_AddNumberToObject(bounds,"height",h);}if(e->type==PAGE_ENTITY_TEXT)cJSON_AddStringToObject(r,"text",e->text->text);}}
 cJSON_AddNumberToObject(root,"selected_page",selected);for(int i=0;i<titleBlocksQ;i++){cJSON *b=cJSON_CreateObject();cJSON_AddItemToArray(blocks,b);cJSON_AddNumberToObject(b,"width_mm",titleBlocks[i]->size.x);cJSON_AddNumberToObject(b,"height_mm",titleBlocks[i]->size.y);cJSON *fields=cJSON_AddArrayToObject(b,"fields");for(TitleBlockRect *r=titleBlocks[i]->rects;r;r=r->next){cJSON *f=cJSON_CreateObject();cJSON_AddItemToArray(fields,f);cJSON_AddStringToObject(f,"label",r->label);cJSON_AddStringToObject(f,"content",r->content);}}
 out=cJSON_PrintUnformatted(root);cJSON_Delete(root);return out;
}
static int doc_updates,doc_raw_presses,doc_scoped_presses,doc_editor_state;
void pm_document_input_tick(int raw,int scoped,int state){doc_updates++;doc_raw_presses+=raw?1:0;doc_scoped_presses+=scoped?1:0;doc_editor_state=state;}
static int shown_editor=-1;
static int restore_workspace=0;
EMSCRIPTEN_KEEPALIVE int pm_document_close_editor(void){for(int i=0;i<5;i++){OG_Viewport *v=OG.viewportsToShow[i];if(v&&(!strcmp(v->title,"DocumentEditor")||!strcmp(v->title,"DocumentEditor_Canvas")||!strcmp(v->title,"TitleBlockEditor")||!strcmp(v->title,"TitleBlockEditor_Canvas")))OG.viewportsToShow[i]=NULL;}OG_CloseViewportByName("DocumentEditor");OG_CloseViewportByName("TitleBlockEditor");if(restore_workspace){OG_OpenViewportByName("Workspace");OG_OpenViewportByName("Workspace_Main");}restore_workspace=0;shown_editor=-1;return 1;}
EMSCRIPTEN_KEEPALIVE int pm_document_resize_editor(void){
 if(shown_editor<0)return 0;OG_Viewport *v=OG_GetViewportByName(shown_editor?"TitleBlockEditor":"DocumentEditor");if(!v||!v->layout)return 0;
 int w=GetScreenWidth()-28,h=GetScreenHeight()-178;if(w<100)w=100;if(h<16)h=16;v->pos=(Vector2){14,130};v->layout->size=(Vector2){w,h};v->noTitleBar=true;v->noBorder=true;v->hideCmd=true;v->resizable=false;OG_ResizeViewport(v,w,1);return 1;
}
EMSCRIPTEN_KEEPALIVE int pm_document_show_editor(int kind){if(kind<0||kind>1||(kind==0&&mainDocument.pagesQ<1)||(kind==1&&!activeTitleBlock))return 0;OG_Viewport *workspace=OG_GetViewportByName("Workspace");int was_open=restore_workspace||(workspace&&!workspace->hidden);pm_document_close_editor();for(int i=0;i<5;i++){OG_Viewport *v=OG.viewportsToShow[i];if(v&&(!strcmp(v->title,"Workspace")||!strcmp(v->title,"Workspace_Main")))OG.viewportsToShow[i]=NULL;}OG_CloseViewportByName("Workspace");restore_workspace=was_open;doc_updates=doc_raw_presses=doc_scoped_presses=doc_editor_state=0;shown_editor=kind;pm_document_resize_editor();OG_OpenViewportByName(kind?"TitleBlockEditor":"DocumentEditor");OG_OpenViewportByName(kind?"TitleBlockEditor_Canvas":"DocumentEditor_Canvas");return 1;}
EMSCRIPTEN_KEEPALIVE int pm_document_add_dimensions(int tree_index){
 if(tree_index<0||tree_index>=treeListQ)return 0;SurfaceTree *t=treeList[tree_index];if(t->annotationsQ>9998)return 0;
 Anchor *top=GetAnchorByName(t,"TopMost"),*bottom=GetAnchorByName(t,"BottomMost"),*left=GetAnchorByName(t,"LeftMost"),*right=GetAnchorByName(t,"RightMost");if(!top||!bottom||!left||!right||top->type!=bottom->type||left->type!=right->type)return 0;
 Annotation *height=AddAnnotation(t,top,bottom),*width=AddAnnotation(t,left,right);if(!height||!width)return 0;height->offset=GetAnchorAbsValue(left)-25;width->offset=GetAnchorAbsValue(top)-25;return 1;
}
EMSCRIPTEN_KEEPALIVE int pm_document_editor_ready(void){
 if(shown_editor<0)return 0;OG_Viewport *root=OG_GetViewportByName(shown_editor?"TitleBlockEditor":"DocumentEditor"),*canvas=OG_GetViewportByName(shown_editor?"TitleBlockEditor_Canvas":"DocumentEditor_Canvas");return root&&canvas&&!root->hidden&&!canvas->hidden&&OG.viewports.tail==canvas&&canvas->size.width>0&&canvas->size.height<0;
}
EMSCRIPTEN_KEEPALIVE const char *pm_document_canvas_bounds(void){
 static char out[160];OG_Viewport *v=OG_GetViewportByName("DocumentEditor_Canvas");if(!v)return "null";snprintf(out,sizeof(out),"{\"x\":%.9g,\"y\":%.9g,\"width\":%.9g,\"height\":%.9g}",v->pos.x,v->pos.y+(v->noTitleBar?0:OG_VIEWPORT_TITLE_H),v->size.width,-v->size.height);return out;
}
EMSCRIPTEN_KEEPALIVE const char *pm_document_canvas_point(double x,double y){
 static char out[128];OG_Viewport *v=OG_GetViewportByName("DocumentEditor_Canvas");if(!v||!position(x,y))return "null";Vector2 p=GetWorldToScreen2D((Vector2){x,y},v->camera);p.x+=v->pos.x;p.y+=v->pos.y+(v->noTitleBar?0:OG_VIEWPORT_TITLE_H);snprintf(out,sizeof(out),"{\"x\":%.9g,\"y\":%.9g}",p.x,p.y);return out;
}
EMSCRIPTEN_KEEPALIVE int pm_document_workspace_ready(void){OG_Viewport *root=OG_GetViewportByName("Workspace"),*canvas=OG_GetViewportByName("Workspace_Main");return root&&canvas&&!root->hidden&&!canvas->hidden;}
EMSCRIPTEN_KEEPALIVE const char *pm_document_interaction_state(void){
 static char out[768];OG_Viewport *v=OG_GetViewportByName("DocumentEditor_Canvas");Vector2 mouse=GetMousePosition(),world=v?GetScreenToWorld2D((Vector2){mouse.x-v->pos.x,mouse.y-v->pos.y-(v->noTitleBar?0:OG_VIEWPORT_TITLE_H)},v->camera):(Vector2){0};snprintf(out,sizeof(out),"{\"shown_editor\":%d,\"focus\":\"%s\",\"switched\":%s,\"left_down\":%s,\"og_state\":%d,\"updates\":%d,\"raw_presses\":%d,\"scoped_presses\":%d,\"editor_state\":%d,\"selected_type\":%d,\"mouse\":[%.9g,%.9g],\"world\":[%.9g,%.9g],\"canvas\":[%.9g,%.9g,%.9g,%.9g]}",shown_editor,OG.viewports.tail?OG.viewports.tail->title:"",OG.viewportJustSwitched?"true":"false",IsMouseButtonDown(MOUSE_LEFT_BUTTON)?"true":"false",OG.state,doc_updates,doc_raw_presses,doc_scoped_presses,doc_editor_state,mainDocument.selectedPage&&mainDocument.selectedPage->selectedEntity?mainDocument.selectedPage->selectedEntity->type:-1,mouse.x,mouse.y,world.x,world.y,v?v->pos.x:0,v?v->pos.y:0,v?v->size.width:0,v?-v->size.height:0);return out;
}
