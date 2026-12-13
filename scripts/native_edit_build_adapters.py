"""Guarded derived-source adapters; original vendor files stay byte-exact.

Only functions owned by the native editing increment. Root build composes these
with its existing derived saver/loader/document adapters, rather than replacing
those adapters or weakening native archive/schema validation.
"""
from pathlib import Path
import json

def adapt_contextmenus(source: str, bridge: Path) -> str:
    required=['static void DuplicateSurface(char *copiesString){','static void RenameSurface(char *name){','static void AlignSurfaces(char *offsetString){','static void FreeSurfaceContextMenu(int opt, void *param){','static void SurfaceContextMenu(char *opt, void *param){']
    if any(source.count(anchor)!=1 for anchor in required) or 'pm_edit_context_action' in source:
        raise ValueError('Original native context action anchors changed')
    # Original generic duplication copies tint, but source-backed duplication
    # omitted it. Preserve actual instance RGB through the original menu too.
    start=source.index('static void DuplicateSurface(char *copiesString){');end=source.index('\n}',start)+2
    segment=source[start:end];anchor='        newSurface->opts = srcSurface->opts;'
    if segment.count(anchor)!=1:raise ValueError('Original duplicate instance-copy anchor changed')
    segment=segment.replace(anchor,anchor+'\n        newSurface->skin.tint = srcSurface->skin.tint;')
    source=source[:start]+segment+source[end:]
    return source+'\n#include '+json.dumps(str((bridge/'native-edit-context.inc').resolve()))+'\n'

def adapt_saver(source: str, bridge: Path) -> str:
    function='static cJSON *serializeSurface(Surface *s){'
    anchor='    cJSON *anchors = cJSON_AddArrayToObject(j, "anchors");'
    if source.count(function)!=1 or 'AdigunSerializePartTint' in source:
        raise ValueError('Original native surface saver anchor changed')
    start=source.index(function);end=source.index('    return j;',start)
    segment=source[start:end]
    if segment.count(anchor)!=1 or segment.count('if (s->opts & SURFACE_OPT_GENERIC)')!=1:
        raise ValueError('Original generic/source surface serialization changed')
    segment=segment.replace(anchor,'    AdigunSerializePartTint(j, s);\n'+anchor)
    include='#include '+json.dumps(str((bridge/'native-edit-saver.inc').resolve()))+'\n'
    return source[:start]+include+segment+source[end:]


def adapt_workspace(source: str, bridge: Path) -> str:
    required=['static State currentState;','static Vector2 *drawingExtensiblePoints[2];','void WorkspaceCancelDrawingExtensible(){']
    if any(source.count(anchor)!=1 for anchor in required) or 'pm_edit_workspace_reset' in source:
        raise ValueError('Original native workspace state anchors changed')
    # Original cancel frees draft coordinates but leaves dangling pointers.
    # Keep ownership exact and make subsequent tool changes/cancel safe.
    start=source.index('void WorkspaceCancelDrawingExtensible(){');end=source.index('\n}',start)+2
    segment=source[start:end]
    for i in range(2):
        old=f'    if (drawingExtensiblePoints[{i}]) free(drawingExtensiblePoints[{i}]);'
        fixed=f'    if (drawingExtensiblePoints[{i}]) {{ free(drawingExtensiblePoints[{i}]); drawingExtensiblePoints[{i}] = NULL; }}'
        if segment.count(old)!=1:
            raise ValueError('Original native draft endpoint ownership changed')
        segment=segment.replace(old,fixed)
    source=source[:start]+segment+source[end:]
    return source+'\n#include '+json.dumps(str((bridge/'native-edit-workspace.inc').resolve()))+'\n'
