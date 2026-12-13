"""Educational steady-load sizing, not a standards/vendor coordination check."""
from math import ceil, isfinite, sqrt
from pydantic import Field
from schemas.graph import StrictModel


class MotorLoad(StrictModel):
    shaft_power_w: float = Field(gt=0)
    line_voltage_v: float = Field(gt=0)
    efficiency: float = Field(gt=0, le=1)
    power_factor: float = Field(gt=0, le=1)
    phases: int = Field(default=3, ge=1, le=3)

    def current_a(self) -> float:
        if self.phases not in (1, 3):
            raise ValueError("Only single-phase or balanced three-phase loads are supported")
        current = self.shaft_power_w / ((sqrt(3) if self.phases == 3 else 1) * self.line_voltage_v * self.efficiency * self.power_factor)
        if not isfinite(current):
            raise ValueError("Calculated current is outside the finite model range")
        return current


def select_breaker(load_current_a: float, ratings_a: tuple[float, ...], margin: float = 1.25) -> float:
    if not isfinite(load_current_a) or load_current_a <= 0 or not isfinite(margin) or margin < 1:
        raise ValueError("Positive finite current and margin >= 1 are required")
    if not ratings_a or any(not isfinite(r) or r <= 0 for r in ratings_a):
        raise ValueError("A positive finite candidate catalog is required")
    required = load_current_a * margin
    for rating in sorted(set(ratings_a)):
        if rating >= required:
            return rating
    raise ValueError("No candidate meets the stated steady-load assumption")


def overload_setpoint(current_a: float, minimum_a: float, maximum_a: float) -> float:
    if not all(isfinite(x) and x > 0 for x in (current_a, minimum_a, maximum_a)) or minimum_a > maximum_a:
        raise ValueError("Invalid overload range")
    setpoint = ceil(current_a * 10) / 10
    if not minimum_a <= current_a <= maximum_a or setpoint > maximum_a:
        raise ValueError("Rated current does not fit the overload range")
    return setpoint
