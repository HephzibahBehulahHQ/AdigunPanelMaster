/* Product-owned exports around the original Apache-2.0 callbacks. Appended only
 * to the guarded browser-derived sidepanel.c; original vendor bytes stay exact. */
void AdigunPersistentPaletteUpdate(OG_Viewport *v){
    if(v->hidden&&currentState!=DRAGGING_COMPONENT_STATE)return;
    ComponentsUpdate(v);
}
void AdigunPersistentPaletteOverlay(OG_Viewport *v){ComponentsRenderOverlay(v);}
void AdigunPersistentInspectorUI(OG_Viewport *v,mu_Context *ctx){
    if(activeTree)Inspector(v,ctx);else GeneralPropertiesSection(v,ctx);
}

int AdigunPersistentPaletteDragging(void){return currentState==DRAGGING_COMPONENT_STATE;}

void AdigunPersistentPaletteCancel(void){currentState=IDLE_STATE;targetComponentNode=NULL;}
