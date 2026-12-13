/* Read-only bounded browser input diagnostics; never synthesizes input or focus. */
#include <emscripten/emscripten.h>
#include <stdlib.h>
#include <string.h>
#include "origami.h"
#include "cJSON.h"
typedef struct {unsigned int frame;int phase,pressed,released,down,right_pressed,right_released,right_down,switched,state,queued;char focus[96];} InputEvent;
static InputEvent events[32];
static unsigned int frame_number;
static int count,next,previous_down[2]={-1,-1},previous_switched[2]={-1,-1};
static char previous_focus[2][96];
static int previous_right[2]={-1,-1};
void pm_native_input_observe(int phase){
 if(phase<0||phase>1)return;if(!phase)frame_number++;
 InputEvent event={0};event.frame=frame_number;event.phase=phase;
 event.pressed=IsMouseButtonPressed(MOUSE_LEFT_BUTTON);event.released=IsMouseButtonReleased(MOUSE_LEFT_BUTTON);event.down=IsMouseButtonDown(MOUSE_LEFT_BUTTON);
 event.right_pressed=IsMouseButtonPressed(MOUSE_RIGHT_BUTTON);event.right_released=IsMouseButtonReleased(MOUSE_RIGHT_BUTTON);event.right_down=IsMouseButtonDown(MOUSE_RIGHT_BUTTON);
 event.switched=OG.viewportJustSwitched;event.state=OG.state;
 for(int i=0;i<5;i++)if(OG.viewportsToShow[i])event.queued++;
 const char *title=OG.viewports.tail?OG.viewports.tail->title:"";strncpy(event.focus,title,sizeof(event.focus)-1);
 if(event.right_pressed||event.right_released||event.right_down!=previous_right[phase]||event.pressed||event.released||event.down!=previous_down[phase]||event.switched!=previous_switched[phase]||strcmp(event.focus,previous_focus[phase])||event.queued){events[next]=event;next=(next+1)%32;if(count<32)count++;}
 previous_right[phase]=event.right_down;previous_down[phase]=event.down;previous_switched[phase]=event.switched;memcpy(previous_focus[phase],event.focus,sizeof(event.focus));
}
EMSCRIPTEN_KEEPALIVE const char *pm_native_input_trace(void){
 static char *output;free(output);output=NULL;cJSON *root=cJSON_CreateObject(),*rows=cJSON_AddArrayToObject(root,"events");cJSON_AddNumberToObject(root,"frame",frame_number);
 for(int i=0;i<count;i++){InputEvent *e=&events[(next-count+i+32)%32];cJSON *row=cJSON_CreateObject();cJSON_AddItemToArray(rows,row);
  cJSON_AddNumberToObject(row,"frame",e->frame);cJSON_AddStringToObject(row,"phase",e->phase?"after-update":"before-update");cJSON_AddStringToObject(row,"focus",e->focus);
  cJSON_AddBoolToObject(row,"pressed",e->pressed);cJSON_AddBoolToObject(row,"released",e->released);cJSON_AddBoolToObject(row,"down",e->down);cJSON_AddBoolToObject(row,"right_pressed",e->right_pressed);cJSON_AddBoolToObject(row,"right_released",e->right_released);cJSON_AddBoolToObject(row,"right_down",e->right_down);cJSON_AddBoolToObject(row,"switched",e->switched);cJSON_AddNumberToObject(row,"state",e->state);cJSON_AddNumberToObject(row,"queued",e->queued);
 }
 output=cJSON_PrintUnformatted(root);cJSON_Delete(root);return output?output:"{}";
}
