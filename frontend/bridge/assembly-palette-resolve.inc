    Vector2 workspaceMousePos = OG_GetMouseViewportPosition(workspace);
    cJSON *assemblyPath=cJSON_GetObjectItem(targetComponentNode,"path");
    int assemblyResolved=pm_assembly_native_palette_point(cJSON_IsString(assemblyPath)?assemblyPath->valuestring:NULL,&workspaceMousePos);
    if(assemblyResolved<0){
        if(IsMouseButtonReleased(MOUSE_LEFT_BUTTON))currentState=IDLE_STATE;
        return;
    }
