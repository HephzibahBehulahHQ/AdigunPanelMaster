/* SPDX-License-Identifier: Apache-2.0; Copyright 2026 HB Elektroniker.
 * Append to the composed derived workspace; do not alter native project data. */
int pm_edit_workspace_idle(void){return currentState==IDLE_STATE;}
int pm_edit_workspace_reset(void){
    if(OG.modalViewport)return 0;
    if(currentState==DRAWING_EXTENSIBLE)WorkspaceCancelDrawingExtensible();
    currentState=IDLE_STATE;targetSurface=NULL;targetAnchor=NULL;targetAnnotation=NULL;
    return 1;
}
