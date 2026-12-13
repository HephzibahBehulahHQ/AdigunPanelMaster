/* Product-owned exports around the original Apache-2.0 callbacks. Appended only
 * to the guarded browser-derived sidepanel.c; original vendor bytes stay exact. */
static int adigunPaletteMode=1;
void AdigunPersistentPaletteMode(int mode){if(mode==1||mode==2)adigunPaletteMode=mode;}
void AdigunPersistentPaletteUI(OG_Viewport *v,mu_Context *ctx){
    if(adigunPaletteMode==2)ExtensbilesUI(v,ctx);else ComponentsUI(v,ctx);
}
void AdigunPersistentPaletteUpdate(OG_Viewport *v){
    if(v->hidden&&currentState!=DRAGGING_COMPONENT_STATE)return;
    if(adigunPaletteMode==2)ExtensiblesUpdate(v);else ComponentsUpdate(v);
}
void AdigunPersistentPaletteOverlay(OG_Viewport *v){
    if(adigunPaletteMode==2)ExtensiblesRenderOverlay(v);else ComponentsRenderOverlay(v);
}
void AdigunPersistentInspectorUI(OG_Viewport *v,mu_Context *ctx){
    if(activeTree)Inspector(v,ctx);else GeneralPropertiesSection(v,ctx);
}
int AdigunPersistentPaletteDragging(void){return currentState==DRAGGING_COMPONENT_STATE;}
void AdigunPersistentPaletteCancel(void){
    currentState=IDLE_STATE;targetComponentNode=NULL;selectedExtensible=NULL;if(WorkspaceIsDrawingExtensible())WorkspaceCancelDrawingExtensible();
}

int AdigunPersistentExtensibleDrawing(void){return WorkspaceIsDrawingExtensible();}
