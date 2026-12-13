/* Product-owned placed-instance identities; original native files stay intact. */
#include <emscripten/emscripten.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include "main.h"
#include "surfaces.h"
#include "cJSON.h"

typedef struct InstanceID { Surface *surface; char uuid[37]; struct InstanceID *next; } InstanceID;
static InstanceID *identities;

EM_JS(void, pm_new_uuid, (char *output), {
    const bytes=new Uint8Array(16);crypto.getRandomValues(bytes);
    bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
    const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
    const uuid=hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
    HEAPU8.set(new TextEncoder().encode(uuid+'\0'),output);
});

void pm_identity_created(Surface *surface) {
    InstanceID *entry=calloc(1,sizeof(*entry));if(!entry)abort();
    entry->surface=surface;pm_new_uuid(entry->uuid);entry->next=identities;identities=entry;
}
void pm_identity_deleted(Surface *surface) {
    InstanceID **link=&identities;
    while(*link){if((*link)->surface==surface){InstanceID *entry=*link;*link=entry->next;free(entry);return;}link=&(*link)->next;}
}
static InstanceID *lookup(Surface *surface) {
    for(InstanceID *entry=identities;entry;entry=entry->next)if(entry->surface==surface)return entry;
    return NULL;
}
const char *pm_uuid_for_surface(Surface *surface) {
    InstanceID *entry=lookup(surface);return entry?entry->uuid:"";
}
EMSCRIPTEN_KEEPALIVE const char *pm_selected_instance_id(void) {
    if(!activeTree || !activeTree->surfaceSelection[0])return "";
    InstanceID *entry=lookup(activeTree->surfaceSelection[0]);return entry?entry->uuid:"";
}
EMSCRIPTEN_KEEPALIVE int pm_select_instance(const char *uuid) {
    if(!uuid)return 0;
    for(InstanceID *entry=identities;entry;entry=entry->next)if(strcmp(entry->uuid,uuid)==0){
        /* Compare addresses against the live model before dereferencing an entry. */
        for(int i=0;i<treeListQ;i++)for(int j=0;j<treeList[i]->surfacesQ;j++)if(treeList[i]->linearSurfaceTree[j]==entry->surface){
            activeTree=treeList[i];SelectSurface(entry->surface,false,false);return 1;
        }
        return 0;
    }return 0;
}
static int valid_uuid(const char *value) {
    if(!value || strlen(value)!=36 || value[14]!='4' || !strchr("89ab",value[19]))return 0;
    for(int i=0;i<36;i++){
        if(i==8||i==13||i==18||i==23){if(value[i]!='-')return 0;}
        else if(!strchr("0123456789abcdef",value[i]))return 0;
    }return 1;
}

EMSCRIPTEN_KEEPALIVE const char *pm_instance_ids(void) {
    static char *output;free(output);output=NULL;
    cJSON *root=cJSON_CreateObject();cJSON_AddNumberToObject(root,"version",1);
    cJSON *rows=cJSON_AddArrayToObject(root,"instances");
    for(int i=0;i<treeListQ;i++)for(int j=0;j<treeList[i]->surfacesQ;j++){
        Surface *surface=treeList[i]->linearSurfaceTree[j];if(IsSurfaceBase(surface))continue;
        InstanceID *entry=lookup(surface);if(!entry){cJSON_Delete(root);return NULL;}
        cJSON *row=cJSON_CreateObject();cJSON_AddItemToArray(rows,row);
        cJSON_AddStringToObject(row,"uuid",entry->uuid);cJSON_AddNumberToObject(row,"tree_index",i);
        cJSON_AddStringToObject(row,"surface_name",surface->name);cJSON_AddStringToObject(row,"catalog_id",surface->id);
    }
    output=cJSON_PrintUnformatted(root);cJSON_Delete(root);return output;
}

EMSCRIPTEN_KEEPALIVE int pm_restore_instance_ids(const char *json) {
    if(!json || strlen(json)>2*1024*1024)return 0;
    cJSON *root=cJSON_Parse(json);if(!root)return 0;
    cJSON *rows=cJSON_GetObjectItemCaseSensitive(root,"instances");
    cJSON *version=cJSON_GetObjectItemCaseSensitive(root,"version");
    if(!cJSON_IsNumber(version)||version->valuedouble!=1||!cJSON_IsArray(rows)){cJSON_Delete(root);return 0;}
    int total=0;for(int i=0;i<treeListQ;i++)for(int j=0;j<treeList[i]->surfacesQ;j++)if(!IsSurfaceBase(treeList[i]->linearSurfaceTree[j]))total++;
    if(total>10000||cJSON_GetArraySize(rows)!=total){cJSON_Delete(root);return 0;}
    InstanceID *pending=NULL;
    cJSON *row; cJSON_ArrayForEach(row,rows){
        cJSON *uuid=cJSON_GetObjectItemCaseSensitive(row,"uuid"),*tree=cJSON_GetObjectItemCaseSensitive(row,"tree_index");
        cJSON *name=cJSON_GetObjectItemCaseSensitive(row,"surface_name"),*catalog=cJSON_GetObjectItemCaseSensitive(row,"catalog_id");
        if(!cJSON_IsString(uuid)||!valid_uuid(uuid->valuestring)||!cJSON_IsNumber(tree)||!isfinite(tree->valuedouble)||tree->valuedouble<0||tree->valuedouble>=treeListQ||floor(tree->valuedouble)!=tree->valuedouble||!cJSON_IsString(name)||!cJSON_IsString(catalog))goto invalid;
        Surface *surface=GetSurfaceByName(treeList[tree->valueint],name->valuestring);
        if(!surface||IsSurfaceBase(surface)||strcmp(surface->id,catalog->valuestring)!=0)goto invalid;
        for(InstanceID *entry=pending;entry;entry=entry->next)if(entry->surface==surface||strcmp(entry->uuid,uuid->valuestring)==0)goto invalid;
        InstanceID *entry=calloc(1,sizeof(*entry));if(!entry)goto invalid;
        entry->surface=surface;strcpy(entry->uuid,uuid->valuestring);entry->next=pending;pending=entry;
    }
    while(identities){InstanceID *entry=identities;identities=entry->next;free(entry);}identities=pending;
    cJSON_Delete(root);return 1;
invalid:
    while(pending){InstanceID *entry=pending;pending=entry->next;free(entry);}cJSON_Delete(root);return 0;
}

/* Large identity companions exceed Emscripten's temporary ccall string stack.
   Read the validated product-owned scratch file into bounded heap storage.
   The original geometry loader never reads this companion. */
EMSCRIPTEN_KEEPALIVE int pm_restore_instance_ids_from_file(void) {
    const char *path="/panelmaster/.adigun-identities-restore.json";
    int length=GetFileLength(path);
    if(length<1||length>2*1024*1024)return 0;
    char *text=LoadFileText(path);if(!text)return 0;
    int result=pm_restore_instance_ids(text);
    UnloadFileText(text);return result;
}
