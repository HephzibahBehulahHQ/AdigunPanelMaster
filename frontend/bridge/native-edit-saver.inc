/* SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 HB Elektroniker.
 * Include before serializeSurface in its guarded derived saver only. */
static void AdigunSerializePartTint(cJSON *j,Surface *s) {
    if(!j||!s||(s->opts&SURFACE_OPT_GENERIC))return;
    cJSON *color=cJSON_AddObjectToObject(j,"color");
    cJSON_AddNumberToObject(color,"r",s->skin.tint.r);
    cJSON_AddNumberToObject(color,"g",s->skin.tint.g);
    cJSON_AddNumberToObject(color,"b",s->skin.tint.b);
}
