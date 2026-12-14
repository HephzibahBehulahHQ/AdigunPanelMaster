/* Detailed attributed native geometry. Separate from the strict envelope bank. */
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
static cJSON *index_root;
static int hex(const char *s,int n){if(!s||strlen(s)!=(size_t)n)return 0;for(int i=0;i<n;i++)if(!((s[i]>='0'&&s[i]<='9')||(s[i]>='a'&&s[i]<='f')))return 0;return 1;}
static int identity(const char *s){return s&&strlen(s)==51&&!strncmp(s,"APM_DETAIL_",11)&&hex(s+11,40);}
static int number(cJSON *n){return cJSON_IsNumber(n)&&isfinite(n->valuedouble)&&fabs(n->valuedouble)<=100000;}
static int positive(cJSON *n){return number(n)&&n->valuedouble>0;}
static cJSON *read_json(const char *path){int n=GetFileLength(path);if(n<1||n>1024*1024)return NULL;char *text=LoadFileText(path);if(!text)return NULL;cJSON *r=cJSON_Parse(text);UnloadFileText(text);return r;}
static int entry(cJSON *row){
 cJSON *id=cJSON_GetObjectItemCaseSensitive(row,"id"),*file=cJSON_GetObjectItemCaseSensitive(row,"file"),*label=cJSON_GetObjectItemCaseSensitive(row,"label"),*sha=cJSON_GetObjectItemCaseSensitive(row,"source_sha256");
 if(!cJSON_IsString(id)||!identity(id->valuestring)||!cJSON_IsString(file)||strlen(file->valuestring)!=55||strncmp(file->valuestring,id->valuestring,51)||strcmp(file->valuestring+51,".mwc")||!cJSON_IsString(label)||!label->valuestring[0]||strlen(label->valuestring)>128||!cJSON_IsString(sha)||!hex(sha->valuestring,64))return 0;
 for(const char *p=label->valuestring;*p;p++)if((unsigned char)*p<32)return 0;
 return positive(cJSON_GetObjectItemCaseSensitive(row,"width"))&&positive(cJSON_GetObjectItemCaseSensitive(row,"height"));
}
static cJSON *parts(void){
 if(!index_root){cJSON *r=read_json("/panelmaster/components/detailed/native-index.json"),*format=cJSON_GetObjectItemCaseSensitive(r,"format"),*rows=cJSON_GetObjectItemCaseSensitive(r,"parts");
  if(!cJSON_IsString(format)||strcmp(format->valuestring,"adigun-detailed-native-index-v1")||!cJSON_IsArray(rows)||cJSON_GetArraySize(rows)<1||cJSON_GetArraySize(rows)>128){cJSON_Delete(r);return NULL;}
  cJSON *row;cJSON_ArrayForEach(row,rows)if(!entry(row)){cJSON_Delete(r);return NULL;}index_root=r;
 }
 return cJSON_GetObjectItemCaseSensitive(index_root,"parts");
}
static int profile(cJSON *body,cJSON *row){
 cJSON *v=cJSON_GetObjectItemCaseSensitive(body,"version"),*type=cJSON_GetObjectItemCaseSensitive(body,"type"),*id=cJSON_GetObjectItemCaseSensitive(body,"id"),*w=cJSON_GetObjectItemCaseSensitive(body,"width"),*h=cJSON_GetObjectItemCaseSensitive(body,"height"),*meta=cJSON_GetObjectItemCaseSensitive(body,"adigun_detailed_source"),*sha=cJSON_GetObjectItemCaseSensitive(meta,"source_sha256");
 if(cJSON_GetArraySize(body)!=7||!cJSON_IsNumber(v)||v->valuedouble!=0||!cJSON_IsNumber(type)||type->valuedouble!=0||!cJSON_IsString(id)||strcmp(id->valuestring,cJSON_GetObjectItemCaseSensitive(row,"id")->valuestring)||!positive(w)||!positive(h)||w->valuedouble!=cJSON_GetObjectItemCaseSensitive(row,"width")->valuedouble||h->valuedouble!=cJSON_GetObjectItemCaseSensitive(row,"height")->valuedouble||!cJSON_IsString(sha)||strcmp(sha->valuestring,cJSON_GetObjectItemCaseSensitive(row,"source_sha256")->valuestring))return 0;
 cJSON *skin=cJSON_GetObjectItemCaseSensitive(body,"skin"),*points=cJSON_GetObjectItemCaseSensitive(skin,"points"),*lods=cJSON_GetObjectItemCaseSensitive(skin,"LOD");int count=cJSON_GetArraySize(points);
 if(!cJSON_IsObject(skin)||cJSON_GetArraySize(skin)!=2||!cJSON_IsArray(points)||count<20||count>10000||!cJSON_IsArray(lods)||cJSON_GetArraySize(lods)!=1)return 0;
 cJSON *p;cJSON_ArrayForEach(p,points){cJSON *x=cJSON_GetObjectItemCaseSensitive(p,"x"),*y=cJSON_GetObjectItemCaseSensitive(p,"y");if(cJSON_GetArraySize(p)!=2||!number(x)||!number(y)||fabs(x->valuedouble)>w->valuedouble/2+.001||fabs(y->valuedouble)>h->valuedouble/2+.001)return 0;}
 cJSON *lod=cJSON_GetArrayItem(lods,0),*zoom=cJSON_GetObjectItemCaseSensitive(lod,"zoom"),*lines=cJSON_GetObjectItemCaseSensitive(lod,"lines");
 if(cJSON_GetArraySize(lod)!=2||!cJSON_IsNumber(zoom)||zoom->valuedouble!=0||!cJSON_IsArray(lines)||cJSON_GetArraySize(lines)<20||cJSON_GetArraySize(lines)>20000)return 0;
 cJSON_ArrayForEach(p,lines){cJSON *a=cJSON_GetObjectItemCaseSensitive(p,"A"),*b=cJSON_GetObjectItemCaseSensitive(p,"B");if(cJSON_GetArraySize(p)!=2||!number(a)||!number(b)||a->valuedouble!=floor(a->valuedouble)||b->valuedouble!=floor(b->valuedouble)||a->valuedouble<0||b->valuedouble<0||a->valuedouble>=count||b->valuedouble>=count||a->valuedouble==b->valuedouble)return 0;}
 return 1;
}
EMSCRIPTEN_KEEPALIVE int pm_detailed_catalogue_count(void){cJSON *rows=parts();return rows?cJSON_GetArraySize(rows):0;}
EMSCRIPTEN_KEEPALIVE int pm_place_detailed_part(int choice,const char *expected_id){
 cJSON *rows=parts();if(!activeTree||!rows||choice<0||choice>=cJSON_GetArraySize(rows)||!identity(expected_id)||activeTree->surfacesQ>=10000)return 0;
 cJSON *row=cJSON_GetArrayItem(rows,choice);if(strcmp(expected_id,cJSON_GetObjectItemCaseSensitive(row,"id")->valuestring))return 0;
 char path[200];snprintf(path,sizeof(path),"/panelmaster/components/detailed/%s",cJSON_GetObjectItemCaseSensitive(row,"file")->valuestring);cJSON *body=read_json(path);int valid=profile(body,row);cJSON_Delete(body);if(!valid)return 0;
 Surface *saved[SURFACE_SELECTION_BUF_LEN];memcpy(saved,activeTree->surfaceSelection,sizeof(saved));Surface *last=activeTree->lastInsertedSurface;int count=activeTree->surfacesQ;
 char *directory=strdup(GetWorkingDirectory());if(!directory)return 0;
 if(!ChangeDirectory("/panelmaster/components/detailed")){free(directory);return 0;}SelectSurface(&activeTree->baseSurface,false,false);
 int loaded=LoadSurface(cJSON_GetObjectItemCaseSensitive(row,"file")->valuestring,NULL);int restored=ChangeDirectory(directory);free(directory);
 if(!loaded||!restored){if(activeTree->surfacesQ==count+1&&activeTree->lastInsertedSurface!=&activeTree->baseSurface)DeleteSurface(activeTree->lastInsertedSurface);activeTree->lastInsertedSurface=last;memcpy(activeTree->surfaceSelection,saved,sizeof(saved));return 0;}
 Surface *part=activeTree->lastInsertedSurface;if(!part||part==&activeTree->baseSurface)return 0;
 if(activeTree->surfacesQ!=count+1||strcmp(part->id,expected_id)){DeleteSurface(part);activeTree->lastInsertedSurface=last;memcpy(activeTree->surfaceSelection,saved,sizeof(saved));return 0;}
 char *name=ResolveSurfaceName(cJSON_GetObjectItemCaseSensitive(row,"label")->valuestring,activeTree);if(!name||SetSurfaceName(part,name)!=0){free(name);DeleteSurface(part);activeTree->lastInsertedSurface=last;memcpy(activeTree->surfaceSelection,saved,sizeof(saved));return 0;}free(name);SetSurfaceGlobalPos(part,(Vector2){0,0});SelectSurface(part,false,false);Solver();return 1;
}
