/* User drawing annotations own only the native workspace input while editing.
 * Native component/palette/Inspector callbacks and Solver must remain live. */
#include <emscripten/emscripten.h>
#include <stdlib.h>
#include "main.h"
#include "origami.h"
#include "surfaces.h"
#include "cJSON.h"
static int annotation_mode;
EMSCRIPTEN_KEEPALIVE int pm_annotation_set_mode(int value){annotation_mode=value?1:0;return annotation_mode;}
int pm_annotation_mode_active(void){return annotation_mode;}
EMSCRIPTEN_KEEPALIVE int pm_annotation_claim_selection(void){if(!activeTree||OG.modalViewport)return 0;SelectSurface(&activeTree->baseSurface,false,false);return 1;}
EMSCRIPTEN_KEEPALIVE const char *pm_annotation_context(void){
 static char *output;free(output);output=NULL;cJSON *root=cJSON_CreateObject();int index=-1;
 for(int i=0;i<treeListQ;i++)if(treeList[i]==activeTree){index=i;break;}
 cJSON_AddNumberToObject(root,"tree_index",index);cJSON_AddStringToObject(root,"tree_name",activeTree?activeTree->baseSurface.name:"");
 output=cJSON_PrintUnformatted(root);cJSON_Delete(root);return output?output:"{}";
}
