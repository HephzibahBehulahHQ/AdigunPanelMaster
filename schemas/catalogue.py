"""Typed source declarations; none of these fields certifies hardware suitability."""
from datetime import date, datetime
from typing import Annotated, Literal
from pydantic import Field, model_validator
from schemas.graph import StrictModel

Positive = Annotated[float, Field(strict=True, gt=0, le=100000)]
Count = Annotated[int, Field(strict=True, ge=1, le=1024)]
Page = Annotated[int, Field(strict=True, ge=1, le=10000)]
Hash = Annotated[str, Field(pattern=r'^[0-9a-f]{64}$')]


class SourceTerminal(StrictModel):
    orderCode: str = Field(pattern=r'^[0-9][A-Za-z0-9_./-]{0,63}$')
    topology: Literal['common', 'isolated', 'isolated-levels']
    levelCount: Count
    clampCount: Count
    mounting: str = Field(min_length=1, max_length=128)
    connectionTechnology: str = Field(min_length=1, max_length=128)
    actuationMethod: str = Field(min_length=1, max_length=128)
    finish: str = Field(min_length=1, max_length=128)
    widthMm: Positive
    heightMm: Positive
    depthMm: Positive
    nominalCrossSectionMm2: Positive
    dimensionPage: Page
    revision: str
    retrievedAt: str
    datasheetSha256: Hash
    nominalVoltage: Positive | None = None
    ratedCurrent: Positive | None = None
    ratingPage: Page | None = None
    ratingStandard: str | None = Field(default=None, min_length=1, max_length=128)
    positions: tuple[Count, ...] | None = None
    groundedLevel: Count | None = None
    connectionDiagramSha256: Hash | None = None
    connectionDiagramPage: Page | None = None

    @model_validator(mode='after')
    def consistent_declarations(self):
        datetime.strptime(self.revision, '%d.%m.%Y')
        date.fromisoformat(self.retrievedAt)
        if self.positions is not None and (len(self.positions) != self.levelCount or sum(self.positions) != self.clampCount):
            raise ValueError('Declared level positions disagree with clamp count')
        if self.groundedLevel is not None and self.groundedLevel > self.levelCount:
            raise ValueError('Grounded level is outside the declared levels')
        if (self.connectionDiagramSha256 is None) != (self.connectionDiagramPage is None):
            raise ValueError('Connection diagram requires both hash and page')
        for value in (self.mounting, self.connectionTechnology, self.actuationMethod, self.finish):
            if not value.strip() or any(ord(c) < 32 for c in value):
                raise ValueError('Invalid source text')
        return self
