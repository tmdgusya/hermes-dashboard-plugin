import * as React from "react";
import { HermesDashboardApp } from "./App";

// Register with the Hermes dashboard plugin registry.
// The SDK has already been injected by the host before this bundle runs.
window.__HERMES_PLUGINS__.register("hermes-dashboard", HermesDashboardApp);
