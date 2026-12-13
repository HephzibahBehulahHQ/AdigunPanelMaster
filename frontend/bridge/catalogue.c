/* Original source-envelope loader. No manufacturer mounting datum is inferred. */
#include <emscripten/emscripten.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "main.h"
#include "surfaces.h"
#include "loader.h"
#include "cJSON.h"
extern void Solver(void);

static cJSON *catalogue_index = NULL;
static cJSON *read_json(const char *path) {
    char *text = LoadFileText(path);
    if (!text) return NULL;
    cJSON *value = cJSON_Parse(text);
    UnloadFileText(text);
    return value;
}
static int valid_id(const char *id) {
    if (!id || strlen(id) != 49 || strncmp(id, "APM_WAGO_", 9) != 0) return 0;
    for (int i=9; i<49; i++) if (!((id[i]>='0'&&id[i]<='9')||(id[i]>='a'&&id[i]<='f'))) return 0;
    return 1;
}
static int positive(cJSON *n) { return cJSON_IsNumber(n) && isfinite(n->valuedouble) && n->valuedouble>0 && n->valuedouble<=100000; }
static int valid_entry(cJSON *row) {
    cJSON *id=cJSON_GetObjectItemCaseSensitive(row,"id"), *file=cJSON_GetObjectItemCaseSensitive(row,"file"), *label=cJSON_GetObjectItemCaseSensitive(row,"label");
    if (!cJSON_IsString(id)||!valid_id(id->valuestring)||!cJSON_IsString(file)||strlen(file->valuestring)!=53||strncmp(file->valuestring,id->valuestring,49)||strcmp(file->valuestring+49,".mwc")) return 0;
    if (!cJSON_IsString(label)||!label->valuestring[0]||strlen(label->valuestring)>128) return 0;
    for(const char *p=label->valuestring;*p;p++)if((unsigned char)*p<32)return 0;
    return positive(cJSON_GetObjectItemCaseSensitive(row,"width"))&&positive(cJSON_GetObjectItemCaseSensitive(row,"height"));
}
static cJSON *parts(void) {
    if (!catalogue_index) {
        cJSON *root=read_json("/panelmaster/components/catalogue/native-index.json");
        cJSON *format=cJSON_GetObjectItemCaseSensitive(root,"format"), *rows=cJSON_GetObjectItemCaseSensitive(root,"parts");
        if (!cJSON_IsString(format)||strcmp(format->valuestring,"adigun-native-catalogue-index-v1")||!cJSON_IsArray(rows)||cJSON_GetArraySize(rows)<1||cJSON_GetArraySize(rows)>4096) { cJSON_Delete(root);return NULL; }
        cJSON *row; cJSON_ArrayForEach(row,rows) if(!valid_entry(row)){cJSON_Delete(root);return NULL;}
        catalogue_index=root;
    }
    return cJSON_GetObjectItemCaseSensitive(catalogue_index,"parts");
}
EMSCRIPTEN_KEEPALIVE int pm_source_catalogue_count(void) {
    cJSON *rows=parts();return rows?cJSON_GetArraySize(rows):0;
}
static int valid_envelope(cJSON *body,cJSON *entry) {
    cJSON *id=cJSON_GetObjectItemCaseSensitive(body,"id"), *version=cJSON_GetObjectItemCaseSensitive(body,"version"), *type=cJSON_GetObjectItemCaseSensitive(body,"type");
    if(!cJSON_IsString(id)||strcmp(id->valuestring,cJSON_GetObjectItemCaseSensitive(entry,"id")->valuestring)||!cJSON_IsNumber(version)||version->valuedouble!=0||!cJSON_IsNumber(type)||type->valuedouble!=0)return 0;
    cJSON *w=cJSON_GetObjectItemCaseSensitive(body,"width"), *h=cJSON_GetObjectItemCaseSensitive(body,"height");
    if(!positive(w)||!positive(h)||w->valuedouble!=cJSON_GetObjectItemCaseSensitive(entry,"width")->valuedouble||h->valuedouble!=cJSON_GetObjectItemCaseSensitive(entry,"height")->valuedouble)return 0;
    cJSON *skin=cJSON_GetObjectItemCaseSensitive(body,"skin"), *points=cJSON_GetObjectItemCaseSensitive(skin,"points"), *lods=cJSON_GetObjectItemCaseSensitive(skin,"LOD");
    if(!cJSON_IsArray(points)||cJSON_GetArraySize(points)!=4||!cJSON_IsArray(lods)||cJSON_GetArraySize(lods)!=1)return 0;
    for(int i=0;i<4;i++){
        cJSON *point=cJSON_GetArrayItem(points,i), *x=cJSON_GetObjectItemCaseSensitive(point,"x"), *y=cJSON_GetObjectItemCaseSensitive(point,"y");
        double wanted_x=(i==0||i==3?-1:1)*w->valuedouble/2, wanted_y=(i<2?-1:1)*h->valuedouble/2;
        if(!cJSON_IsNumber(x)||!cJSON_IsNumber(y)||x->valuedouble!=wanted_x||y->valuedouble!=wanted_y)return 0;
    }
    cJSON *lod=cJSON_GetArrayItem(lods,0), *zoom=cJSON_GetObjectItemCaseSensitive(lod,"zoom"), *lines=cJSON_GetObjectItemCaseSensitive(lod,"lines");
    if(!cJSON_IsNumber(zoom)||zoom->valuedouble!=0||!cJSON_IsArray(lines)||cJSON_GetArraySize(lines)!=4)return 0;
    for(int i=0;i<4;i++){cJSON *line=cJSON_GetArrayItem(lines,i), *a=cJSON_GetObjectItemCaseSensitive(line,"A"), *b=cJSON_GetObjectItemCaseSensitive(line,"B");if(!cJSON_IsNumber(a)||!cJSON_IsNumber(b)||a->valuedouble!=i||b->valuedouble!=(i+1)%4)return 0;}
    return 1;
}
EMSCRIPTEN_KEEPALIVE int pm_place_source_part(int index,const char *expected_id) {
    cJSON *rows=parts();if(!activeTree||!rows||index<0||index>=cJSON_GetArraySize(rows)||!valid_id(expected_id))return 0;
    cJSON *entry=cJSON_GetArrayItem(rows,index);const char *id=cJSON_GetObjectItemCaseSensitive(entry,"id")->valuestring;
    if(strcmp(id,expected_id))return 0;
    char path[160];snprintf(path,sizeof(path),"/panelmaster/components/catalogue/%s",cJSON_GetObjectItemCaseSensitive(entry,"file")->valuestring);
    cJSON *body=read_json(path);int valid=valid_envelope(body,entry);cJSON_Delete(body);if(!valid)return 0;
    Surface *previous[SURFACE_SELECTION_BUF_LEN];memcpy(previous,activeTree->surfaceSelection,sizeof(previous));Surface *last=activeTree->lastInsertedSurface;
    if(!ChangeDirectory("/panelmaster/components/catalogue"))return 0;
    SelectSurface(&activeTree->baseSurface,false,false);
    if(!LoadSurface((char*)cJSON_GetObjectItemCaseSensitive(entry,"file")->valuestring,NULL)){memcpy(activeTree->surfaceSelection,previous,sizeof(previous));return 0;}
    Surface *part=activeTree->lastInsertedSurface;
    if(!part||part==&activeTree->baseSurface )return 0;
    if(strcmp(part->id,id)||part->skin.pointsQ!=4||part->skin.lodsQ!=1){DeleteSurface(part);activeTree->lastInsertedSurface=last;memcpy(activeTree->surfaceSelection,previous,sizeof(previous));return 0;}
    char *name=ResolveSurfaceName(cJSON_GetObjectItemCaseSensitive(entry,"label")->valuestring,activeTree);
    if(!name||SetSurfaceName(part,name)!=0){free(name);DeleteSurface(part);activeTree->lastInsertedSurface=last;memcpy(activeTree->surfaceSelection,previous,sizeof(previous));return 0;}
    free(name);SetSurfaceGlobalPos(part,(Vector2){0,0});SelectSurface(part,false,false);Solver();return 1;
}
