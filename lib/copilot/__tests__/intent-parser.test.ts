/**
 * Unit Tests for Intent Parser
 * Tests the intent parsing logic with various command patterns
 *
 * Run with: npm test -- intent-parser.test.ts
 * Or with: node --test intent-parser.test.ts
 */

import {
  parseIntent,
  isActionableIntent,
  describeIntent,
  type ParsedIntent,
} from "../intent-parser";

describe("Intent Parser", () => {
  describe("parseIntent - Fix Commands", () => {
    test("should parse 'Fix overtime violations for California employees'", () => {
      const result = parseIntent(
        "Fix overtime violations for California employees",
      );
      expect(result.type).toBe("fix");
      expect(result.action).toBe("fix");
      expect(result.state).toBe("CA");
      expect(result.violationType).toBe("overtime");
      expect(result.confidence).toBeGreaterThan(0.8);
    });

    test("should parse 'Fix CA overtime violations'", () => {
      const result = parseIntent("Fix CA overtime violations");
      expect(result.type).toBe("fix");
      expect(result.state).toBe("CA");
      expect(result.violationType).toBe("overtime");
    });

    test("should parse 'Fix NY minimum wage violations'", () => {
      const result = parseIntent("Fix NY minimum wage violations");
      expect(result.type).toBe("fix");
      expect(result.state).toBe("NY");
      expect(result.violationType).toBe("minimum_wage");
    });

    test("should parse 'Fix TX meal break violations'", () => {
      const result = parseIntent("Fix TX meal break violations");
      expect(result.type).toBe("fix");
      expect(result.state).toBe("TX");
      expect(result.violationType).toBe("meal_rest_break");
    });

    test("should parse with abbreviated overtime 'OT'", () => {
      const result = parseIntent("Fix OT violations for CA");
      expect(result.violationType).toBe("overtime");
      expect(result.state).toBe("CA");
    });
  });

  describe("parseIntent - Show/Query Commands", () => {
    test("should parse 'Show CA overtime violations'", () => {
      const result = parseIntent("Show CA overtime violations");
      expect(result.type).toBe("query");
      expect(result.action).toBe("show");
      expect(result.state).toBe("CA");
      expect(result.violationType).toBe("overtime");
    });

    test("should parse 'What are the NY minimum wage violations?'", () => {
      const result = parseIntent("What are the NY minimum wage violations?");
      expect(result.type).toBe("query");
      expect(result.action).toBe("show");
      expect(result.state).toBe("NY");
    });

    test("should parse 'Display TX violations'", () => {
      const result = parseIntent("Display TX violations");
      expect(result.type).toBe("query");
      expect(result.state).toBe("TX");
    });

    test("should parse 'List CA overtime'", () => {
      const result = parseIntent("List CA overtime");
      expect(result.type).toBe("query");
      expect(result.state).toBe("CA");
      expect(result.violationType).toBe("overtime");
    });
  });

  describe("parseIntent - Generate CSV Commands", () => {
    test("should parse 'Generate CSV for CA overtime'", () => {
      const result = parseIntent("Generate CSV for CA overtime");
      expect(result.type).toBe("generate");
      expect(result.action).toBe("generate_csv");
      expect(result.state).toBe("CA");
      expect(result.violationType).toBe("overtime");
    });

    test("should parse 'Create CSV for NY minimum wage violations'", () => {
      const result = parseIntent("Create CSV for NY minimum wage violations");
      expect(result.type).toBe("generate");
      expect(result.state).toBe("NY");
      expect(result.violationType).toBe("minimum_wage");
    });

    test("should parse 'Export TX corrections'", () => {
      const result = parseIntent("Export TX corrections");
      expect(result.type).toBe("generate");
      expect(result.state).toBe("TX");
    });
  });

  describe("parseIntent - State Normalization", () => {
    test("should normalize 'California' to 'CA'", () => {
      const result = parseIntent("Fix overtime violations in California");
      expect(result.state).toBe("CA");
    });

    test("should normalize 'Calif' to 'CA'", () => {
      const result = parseIntent("Fix overtime for Calif employees");
      expect(result.state).toBe("CA");
    });

    test("should normalize 'New York' to 'NY'", () => {
      const result = parseIntent("Fix violations in New York");
      expect(result.state).toBe("NY");
    });

    test("should normalize 'Texas' to 'TX'", () => {
      const result = parseIntent("Fix violations for Texas");
      expect(result.state).toBe("TX");
    });

    test("should handle uppercase state codes", () => {
      const result = parseIntent("Fix violations in CA");
      expect(result.state).toBe("CA");
    });

    test("should handle lowercase state codes", () => {
      const result = parseIntent("Fix violations in ca");
      expect(result.state).toBe("CA");
    });
  });

  describe("parseIntent - Violation Type Normalization", () => {
    test("should normalize 'overtime' variations", () => {
      const tests = [
        "Fix overtime violations",
        "Fix OT violations",
        "Fix over time violations",
      ];

      tests.forEach((cmd) => {
        const result = parseIntent(cmd);
        expect(result.violationType).toBe("overtime");
      });
    });

    test("should normalize 'minimum wage' variations", () => {
      const tests = [
        "Fix minimum wage violations",
        "Fix min wage violations",
        "Fix wage violations",
      ];

      tests.forEach((cmd) => {
        const result = parseIntent(cmd);
        expect(result.violationType).toBe("minimum_wage");
      });
    });

    test("should normalize 'meal/rest break' variations", () => {
      const tests = [
        "Fix meal break violations",
        "Fix rest break violations",
        "Fix break violations",
      ];

      tests.forEach((cmd) => {
        const result = parseIntent(cmd);
        expect(result.violationType).toBe("meal_rest_break");
      });
    });
  });

  describe("parseIntent - Unknown Commands", () => {
    test("should return 'unknown' for unclear commands", () => {
      const result = parseIntent("Tell me about labor law");
      expect(result.type).toBe("unknown");
      expect(result.confidence).toBeLessThan(0.8);
    });

    test("should return 'unknown' for vague state references", () => {
      const result = parseIntent("Fix violations somewhere");
      expect(result.type).toBe("unknown");
    });

    test("should return null state for unsupported states", () => {
      const result = parseIntent("Fix violations in Florida");
      expect(result.state).toBeNull();
    });

    test("should return null violationType for unrecognized types", () => {
      const result = parseIntent("Fix workplace safety violations");
      expect(result.violationType).toBeNull();
    });
  });

  describe("parseIntent - Confidence Scoring", () => {
    test("should have high confidence with state + type + action", () => {
      const result = parseIntent("Fix CA overtime violations");
      expect(result.confidence).toBeGreaterThan(0.8);
    });

    test("should have medium confidence with missing components", () => {
      const result = parseIntent("Fix violations");
      expect(result.confidence).toBeLessThan(0.8);
    });

    test("should have low confidence for unknown commands", () => {
      const result = parseIntent("What is labor law?");
      expect(result.confidence).toBe(0);
    });

    test("should increase confidence with explicit action verb", () => {
      const result1 = parseIntent("Fix CA overtime");
      const result2 = parseIntent("CA overtime");
      expect(result1.confidence).toBeGreaterThanOrEqual(result2.confidence);
    });
  });

  describe("isActionableIntent", () => {
    test("should return true for high-confidence complete intents", () => {
      const intent = parseIntent("Fix CA overtime violations");
      expect(isActionableIntent(intent)).toBe(true);
    });

    test("should return false for low-confidence intents", () => {
      const intent = parseIntent("What about CA?");
      expect(isActionableIntent(intent)).toBe(false);
    });

    test("should return false for intents missing state", () => {
      const intent = parseIntent("Fix overtime violations");
      expect(isActionableIntent(intent)).toBe(false);
    });

    test("should return false for intents missing violation type", () => {
      const intent = parseIntent("Fix CA violations");
      expect(isActionableIntent(intent)).toBe(false);
    });

    test("should return false for unknown intent types", () => {
      const intent = parseIntent("Tell me a story");
      expect(isActionableIntent(intent)).toBe(false);
    });
  });

  describe("describeIntent", () => {
    test("should generate description for fix intent", () => {
      const intent = parseIntent("Fix CA overtime violations");
      const desc = describeIntent(intent);
      expect(desc).toContain("Fix");
      expect(desc).toContain("overtime");
      expect(desc).toContain("CA");
    });

    test("should generate description for query intent", () => {
      const intent = parseIntent("Show NY minimum wage violations");
      const desc = describeIntent(intent);
      expect(desc).toContain("Show");
      expect(desc).toContain("minimum wage");
      expect(desc).toContain("NY");
    });

    test("should generate description for unknown intent", () => {
      const intent = parseIntent("Random text");
      const desc = describeIntent(intent);
      expect(desc).toContain("Unable to understand");
    });
  });

  describe("Edge Cases", () => {
    test("should handle extra whitespace", () => {
      const result = parseIntent("  Fix   CA   overtime   violations  ");
      expect(result.state).toBe("CA");
      expect(result.violationType).toBe("overtime");
    });

    test("should handle mixed case", () => {
      const result = parseIntent("FIX ca OVERTIME violations");
      expect(result.state).toBe("CA");
      expect(result.violationType).toBe("overtime");
    });

    test("should handle punctuation", () => {
      const result = parseIntent("Fix CA overtime violations?");
      expect(result.state).toBe("CA");
      expect(result.violationType).toBe("overtime");
    });

    test("should handle state before action verb", () => {
      const result = parseIntent("CA overtime violations need fixing");
      expect(result.state).toBe("CA");
      expect(result.violationType).toBe("overtime");
    });

    test("should preserve raw command", () => {
      const cmd = "Fix CA overtime violations";
      const result = parseIntent(cmd);
      expect(result.rawCommand).toBe(cmd);
    });
  });

  describe("Real-world Examples", () => {
    test("should handle example 1: casual fix command", () => {
      const result = parseIntent(
        "Hey, can you fix the CA overtime violations for me?",
      );
      expect(result.type).toBe("fix");
      expect(result.state).toBe("CA");
      expect(result.violationType).toBe("overtime");
    });

    test("should handle example 2: status check", () => {
      const result = parseIntent("What NY violations do we have?");
      expect(result.type).toBe("query");
      expect(result.state).toBe("NY");
    });

    test("should handle example 3: abbreviated command", () => {
      const result = parseIntent("Generate TX minimum wage CSV");
      expect(result.type).toBe("generate");
      expect(result.state).toBe("TX");
      expect(result.violationType).toBe("minimum_wage");
    });

    test("should handle example 4: formal request", () => {
      const result = parseIntent(
        "Please generate correction file for California meal break violations",
      );
      expect(result.state).toBe("CA");
      expect(result.violationType).toBe("meal_rest_break");
    });
  });
});
