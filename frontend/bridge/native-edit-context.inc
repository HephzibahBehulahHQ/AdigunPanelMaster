/* SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 HB Elektroniker.
 * Append ONLY to the guarded browser-derived original contextmenus.c.
 * Calls the original static actions; never route arbitrary menu strings. */
#include <math.h>
#include <ctype.h>
int pm_edit_context_action(int action,double value,const char *text) {
    if(!activeTree||OG.modalViewport)return 0;
    Surface *s=activeTree->surfaceSelection[0];if(!s)return 0;
    if(action==1){
        if(IsSurfaceBase(s)||!text||!text[0]||strlen(text)>128)return 0;
        int visible=0;for(const unsigned char *p=(const unsigned char*)text;*p;p++){if(*p<32||*p==127)return 0;if(!isspace(*p))visible=1;}
        if(!visible||(!IsSurfaceNameAvailable(activeTree,(char*)text)&&strcmp(s->name,text)))return 0;
        char name[129];snprintf(name,sizeof(name),"%s",text);RenameSurface(name);return strcmp(s->name,text)==0;
    }
    if(action==2||action==3){
        if(!isfinite(value)||value<0||value>1000||!s->children||!isfinite(s->globalRotation)||!isfinite(s->globalPos.x)||!isfinite(s->globalPos.y)||fmodf(fabsf(s->globalRotation),90)>0.001)return 0;
        int count=0;double extent=0;
        for(Surface *c=s->children;c;c=c->next){if(++count>256||c->children||IsSurfaceAnchored(c)||(c->opts&(SURFACE_OPT_FIXED_X|SURFACE_OPT_FIXED_Y))||!isfinite(c->size.x)||!isfinite(c->size.y)||c->size.x<=0||c->size.y<=0)return 0;extent+=fmax(c->size.x,c->size.y)+value;}
        if(!isfinite(extent)||extent>100000)return 0;
        char offset[48];snprintf(offset,sizeof(offset),"%.6f",value);int old=alignCase;alignCase=action==2?0:2;AlignSurfaces(offset);alignCase=old;return 1;
    }
    if(IsSurfaceBase(s))return 0;
    if(action==4||action==5){
        if(s->type==SURFACE_EXTENSIBLE)return 0;
        int axis=action-4;if(!s->anchors[axis])return 0;
        /* Clearing a surface reference does not delete/alter the anchor. */
        FreeSurfaceContextMenu(axis,NULL);return s->anchors[axis]==NULL;
    }
    if(action==6){if(!s->parent||s->parent->children==s)return 0;SurfaceContextMenu("Shift Up",NULL);return 1;}
    if(action==7){if(!s->next)return 0;SurfaceContextMenu("Shift Down",NULL);return 1;}
    return 0;
}
