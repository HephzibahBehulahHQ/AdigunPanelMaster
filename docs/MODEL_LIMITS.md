# Reference model limits

The initial CLI is an executable synthetic engineering example, not a released CAD Studio or a validated electrical installation.

Motor current uses balanced three-phase shaft power divided by sqrt(3), line voltage, efficiency and power factor. Single-phase uses the corresponding one-phase denominator. Candidate breaker selection applies an explicitly educational 1.25 steady-load multiplier to a caller-supplied catalog. Overload setpoint rounds upward to 0.1 A inside a supplied range. These rules do not establish IEC/UL/NEC compliance, inrush coordination, conductor protection, short-circuit withstand, thermal performance or manufacturer approval.

The drainage reference uses a bounded fixed clock, fractional water level, constant inflow/pump flow and a synthetic overload at six seconds. Duty control has 40%/20% hysteresis. Its PLC reference rung requests standby when duty is commanded, duty feedback is absent and the physical X04 NC overload input is low. The overload wire's actual NO/NC state generates the input; the expected contract is used only for verification. The HMI alarm latches above 73%. Verification reports a missed 0.5-second failover window with CAD/PLC citations. It reports incomplete/unexercised scenarios rather than passing them silently.

Changing NO to NC must change computed traces and fix the seam. This is not a full IEC 61131-3 runtime, contactor/network physics solver, HMI screen compiler, calibrated fluid model or hardware test. Those remain acceptance work. BOM currently lists graph components with source citations; it is not a manufacturing bill with purchasable vendor SKUs.
