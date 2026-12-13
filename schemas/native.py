"""Read-only contract for the actual pm_snapshot v1 bridge output."""
from typing import Literal
from pydantic import Field, model_validator
from pydantic import UUID4
from schemas.graph import StrictModel, Citation


class NativeSurface(StrictModel):
    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    x_mm: float
    y_mm: float
    width_mm: float = Field(ge=0)
    height_mm: float = Field(ge=0)
    rotation_deg: float


class NativeAnchor(StrictModel):
    name: str = Field(min_length=1)
    value_mm: float
    locked: bool


class NativeTree(StrictModel):
    tree_index: int = Field(strict=True, ge=0)
    width_mm: float = Field(gt=0)
    height_mm: float = Field(gt=0)
    surfaces: tuple[NativeSurface, ...]
    anchors: tuple[NativeAnchor, ...]

    @model_validator(mode="after")
    def unique_instances(self):
        if len({s.name for s in self.surfaces}) != len(self.surfaces):
            raise ValueError("Native instance names must be unique within a tree")
        return self


class NativeSnapshot(StrictModel):
    kind: Literal["panelmaster-native-geometry"]
    version: Literal[1]
    units: Literal["mm"]
    library_loaded: bool
    trees: tuple[NativeTree, ...]

    @model_validator(mode="after")
    def native_indices(self):
        if [t.tree_index for t in self.trees] != list(range(len(self.trees))):
            raise ValueError("Native tree indices must match their snapshot order")
        return self


class NativeBinding(StrictModel):
    component_id: str = Field(min_length=1)
    tree_index: int = Field(strict=True, ge=0)
    surface_name: str = Field(min_length=1)
    catalog_id: str = Field(min_length=1)
    citation: Citation


class NativeBindingSet(StrictModel):
    version: Literal[1] = 1
    graph_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    snapshot_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    bindings: tuple[NativeBinding, ...]

    @model_validator(mode="after")
    def one_to_one(self):
        if len({b.component_id for b in self.bindings}) != len(self.bindings):
            raise ValueError("An electrical component cannot bind to multiple native instances")
        if len({(b.tree_index, b.surface_name) for b in self.bindings}) != len(self.bindings):
            raise ValueError("A native instance cannot bind to multiple electrical components")
        return self


class NativeInstance(StrictModel):
    uuid: UUID4
    tree_index: int = Field(strict=True, ge=0)
    surface_name: str = Field(min_length=1)
    catalog_id: str = Field(min_length=1)


class NativeInstanceRegistry(StrictModel):
    version: Literal[1] = 1
    instances: tuple[NativeInstance, ...] = Field(max_length=10000)

    @model_validator(mode="after")
    def unique_instances(self):
        if len({i.uuid for i in self.instances}) != len(self.instances):
            raise ValueError("Native instance UUIDs must be unique")
        if len({(i.tree_index, i.surface_name) for i in self.instances}) != len(self.instances):
            raise ValueError("Native instance selectors must be unique")
        return self


class PersistentNativeBinding(StrictModel):
    component_id: str = Field(min_length=1)
    instance_uuid: UUID4
    catalog_id: str = Field(min_length=1)
    citation: Citation


class PersistentBindingSet(StrictModel):
    version: Literal[2] = 2
    graph_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    bindings: tuple[PersistentNativeBinding, ...]

    @model_validator(mode="after")
    def one_to_one(self):
        if len({b.component_id for b in self.bindings}) != len(self.bindings):
            raise ValueError("Electrical components must have unique native bindings")
        if len({b.instance_uuid for b in self.bindings}) != len(self.bindings):
            raise ValueError("A native UUID cannot bind to multiple electrical components")
        return self
