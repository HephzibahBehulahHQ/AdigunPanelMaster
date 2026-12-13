import copy
import math
import unittest
from pydantic import ValidationError
from engines.drainage import reference_graph, Scenario, simulate
from engines.sizing import MotorLoad, select_breaker, overload_setpoint
from schemas.graph import DesignGraph


class CoreTests(unittest.TestCase):
    def test_graph_roundtrip_preserves_native_identity_and_citations(self):
        g = reference_graph()
        self.assertEqual(DesignGraph.model_validate_json(g.model_dump_json()), g)
        before = g.model_dump_json()
        simulate(g)
        self.assertEqual(g.model_dump_json(), before)

    def test_dangling_endpoints_duplicate_tags_and_extra_fields_fail(self):
        original = reference_graph().model_dump()
        for mutate in [lambda d: d["wires"][0]["source"].update(terminal="missing"),
                       lambda d: d.update(components=d["components"] + (d["components"][0],)),
                       lambda d: d.update(plc_tags=d["plc_tags"] + (d["plc_tags"][0],)),
                       lambda d: d.update(secret_admin=True)]:
            data = copy.deepcopy(original)
            mutate(data)
            with self.assertRaises(ValidationError):
                DesignGraph.model_validate(data)

    def test_motor_current_and_catalog_boundaries(self):
        load = MotorLoad(shaft_power_w=1500, line_voltage_v=200, efficiency=0.85, power_factor=0.8)
        self.assertAlmostEqual(load.current_a(), 1500/(math.sqrt(3)*200*0.85*0.8))
        self.assertEqual(select_breaker(load.current_a(), (16, 6, 10)), 10)
        self.assertEqual(overload_setpoint(load.current_a(), 5, 8), 6.4)
        with self.assertRaises(ValueError):
            select_breaker(20, (6, 10))
        with self.assertRaises(ValueError):
            overload_setpoint(8.01, 5, 8)

    def test_nonfinite_inputs_are_rejected(self):
        for value in (float("nan"), float("inf"), -1):
            with self.assertRaises(ValueError):
                select_breaker(value, (10, 16))
            with self.assertRaises(ValidationError):
                Scenario(inflow_per_s=value)

    def test_contact_fix_changes_real_trace_and_clears_failure(self):
        bad = simulate(reference_graph("NO"))
        good = simulate(reference_graph("NC"))
        self.assertFalse(bad["passed"])
        self.assertTrue(good["passed"])
        self.assertIn("FAILOVER_MISSED", {x["code"] for x in bad["failures"]})
        at_trip = lambda r: next(x for x in r["trace"] if x["time_s"] == 6)
        self.assertTrue(at_trip(bad)["x04"])
        self.assertFalse(at_trip(good)["x04"])
        self.assertFalse(at_trip(bad)["standby_running"])
        self.assertTrue(at_trip(good)["standby_running"])
        self.assertGreater(bad["trace"][-1]["level"], good["trace"][-1]["level"])
        self.assertTrue(bad["trace"][-1]["alarm_latched"])
        self.assertFalse(good["trace"][-1]["alarm_latched"])
        self.assertTrue(all(x["citations"] for x in bad["failures"]))

    def test_clock_and_input_changes_are_not_prerecorded(self):
        a = simulate(reference_graph(), Scenario(step_s=0.2, inflow_per_s=0.03))
        b = simulate(reference_graph(), Scenario(step_s=0.2, inflow_per_s=0.06))
        self.assertEqual(len(a["trace"]), 61)
        self.assertNotEqual(a["trace"][-1]["level"], b["trace"][-1]["level"])
        self.assertEqual(a, simulate(reference_graph(), Scenario(step_s=0.2, inflow_per_s=0.03)))

    def test_unexercised_and_truncated_faults_do_not_pass(self):
        self.assertFalse(simulate(reference_graph(), Scenario(duration_s=2))["passed"])
        self.assertIn("FAILOVER_WINDOW_INCOMPLETE", {x["code"] for x in simulate(reference_graph(), Scenario(duration_s=6.2))["failures"]})
        with self.assertRaises(ValueError):
            simulate(reference_graph(), Scenario(step_s=0.000001))


if __name__ == "__main__":
    unittest.main()
