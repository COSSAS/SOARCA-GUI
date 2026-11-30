import { describe, expect, it } from "vitest";

import type { Step } from "@/types";

import { getVariableUse } from "./variableUse";

describe("getVariableUse", () => {
  it("counts variables the step content uses as inputs, like in_args", () => {
    const step = {
      type: "action",
      name: "Uses __in_name__ only in its name",
      commands: [
        {
          type: "http-api",
          command: "POST /__path__ HTTP/1.1",
          content: '{"title":"__title__:value","host":"__host__:value"}',
        },
      ],
      in_args: ["__host__"],
      out_args: ["__result__"],
      step_variables: { __local__: { type: "string", value: "__ignored__" } },
    } as Step;

    expect(getVariableUse(step)).toEqual({
      inputs: ["__host__", "__path__", "__title__"],
      outputs: ["__result__"],
    });
  });
});
