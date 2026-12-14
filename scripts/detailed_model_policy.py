"""Explicit reviewed runtime distribution subset; preserve quarantined research."""
RUNTIME_SOURCE_ALLOWLIST = frozenset({'EZ9F16110', 'DIN-rail'})


def runtime_allowed(part):
    return part.get('source_id', part.get('id')) in RUNTIME_SOURCE_ALLOWLIST and part.get('runtime_distribution') == 'allowed'
