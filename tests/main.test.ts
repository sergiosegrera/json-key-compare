import { describe, expect, test } from "bun:test";
import { findMissingKeys, isObject } from "../main";

describe("isObject", () => {
  test("returns true for plain objects", () => {
    expect(isObject({})).toBe(true);
    expect(isObject({ key: "value" })).toBe(true);
  });

  test("returns false for arrays", () => {
    expect(isObject([])).toBe(false);
    expect(isObject([1, 2, 3])).toBe(false);
  });

  test("returns false for primitives", () => {
    expect(isObject(null)).toBe(false);
    expect(isObject(undefined)).toBe(false);
    expect(isObject("string")).toBe(false);
    expect(isObject(123)).toBe(false);
    expect(isObject(true)).toBe(false);
  });
});

describe("findMissingKeys", () => {
  describe("basic cases", () => {
    test("returns empty array when both objects are empty", () => {
      expect(findMissingKeys({}, {})).toEqual([]);
    });

    test("returns empty array when secondary has all keys", () => {
      const base = { name: "test", version: "1.0" };
      const secondary = { name: "test", version: "1.0" };
      expect(findMissingKeys(base, secondary)).toEqual([]);
    });

    test("returns empty array when secondary has extra keys", () => {
      const base = { name: "test" };
      const secondary = { name: "test", extra: "value" };
      expect(findMissingKeys(base, secondary)).toEqual([]);
    });

    test("finds single missing key", () => {
      const base = { name: "test", version: "1.0" };
      const secondary = { name: "test" };
      expect(findMissingKeys(base, secondary)).toEqual(["version"]);
    });

    test("finds multiple missing keys", () => {
      const base = { a: 1, b: 2, c: 3 };
      const secondary = { a: 1 };
      expect(findMissingKeys(base, secondary)).toEqual(["b", "c"]);
    });
  });

  describe("nested objects", () => {
    test("finds missing key in nested object", () => {
      const base = { config: { debug: true, level: 5 } };
      const secondary = { config: { debug: true } };
      expect(findMissingKeys(base, secondary)).toEqual(["config.level"]);
    });

    test("finds missing nested object entirely", () => {
      const base = { config: { debug: true } };
      const secondary = {};
      expect(findMissingKeys(base, secondary)).toEqual(["config"]);
    });

    test("finds deeply nested missing keys", () => {
      const base = {
        level1: {
          level2: {
            level3: {
              value: "deep",
            },
          },
        },
      };
      const secondary = {
        level1: {
          level2: {},
        },
      };
      expect(findMissingKeys(base, secondary)).toEqual([
        "level1.level2.level3",
      ]);
    });

    test("handles multiple nested missing keys", () => {
      const base = {
        config: {
          database: { host: "localhost", port: 5432 },
          cache: { enabled: true, ttl: 300 },
        },
      };
      const secondary = {
        config: {
          database: { host: "localhost" },
          cache: { enabled: true },
        },
      };
      expect(findMissingKeys(base, secondary)).toEqual([
        "config.database.port",
        "config.cache.ttl",
      ]);
    });
  });

  describe("edge cases", () => {
    test("handles null values in secondary", () => {
      const base = { key: "value" };
      const secondary = { key: null };
      // Key exists, just has null value - not missing
      expect(findMissingKeys(base, secondary)).toEqual([]);
    });

    test("handles empty string values", () => {
      const base = { key: "value" };
      const secondary = { key: "" };
      expect(findMissingKeys(base, secondary)).toEqual([]);
    });

    test("handles arrays as values (not compared deeply)", () => {
      const base = { items: [1, 2, 3] };
      const secondary = { items: [] };
      // Arrays are not compared deeply - key exists
      expect(findMissingKeys(base, secondary)).toEqual([]);
    });

    test("handles mixed types", () => {
      const base = {
        string: "test",
        number: 42,
        boolean: true,
        null: null,
        array: [1, 2],
        object: { nested: true },
      };
      const secondary = {
        string: "different",
        number: 0,
        boolean: false,
        null: null,
        array: [],
      };
      expect(findMissingKeys(base, secondary)).toEqual(["object"]);
    });

    test("returns empty when base is not an object", () => {
      expect(findMissingKeys("string", {})).toEqual([]);
      expect(findMissingKeys(123, {})).toEqual([]);
      expect(findMissingKeys(null, {})).toEqual([]);
      expect(findMissingKeys([], {})).toEqual([]);
    });

    test("finds all keys when secondary is not an object", () => {
      const base = { a: 1, b: 2 };
      expect(findMissingKeys(base, "string")).toEqual(["a", "b"]);
      expect(findMissingKeys(base, null)).toEqual(["a", "b"]);
      expect(findMissingKeys(base, [])).toEqual(["a", "b"]);
    });
  });

  describe("real-world scenarios", () => {
    test("package.json comparison", () => {
      const base = {
        name: "my-app",
        version: "1.0.0",
        scripts: {
          dev: "vite",
          build: "vite build",
          test: "vitest",
        },
        dependencies: {
          react: "^18.0.0",
          typescript: "^5.0.0",
        },
      };
      const secondary = {
        name: "my-app",
        version: "1.0.0",
        scripts: {
          dev: "vite",
        },
        dependencies: {
          react: "^18.0.0",
        },
      };
      expect(findMissingKeys(base, secondary)).toEqual([
        "scripts.build",
        "scripts.test",
        "dependencies.typescript",
      ]);
    });

    test("config file comparison", () => {
      const base = {
        server: {
          host: "0.0.0.0",
          port: 3000,
          ssl: {
            enabled: true,
            cert: "/path/to/cert",
            key: "/path/to/key",
          },
        },
        logging: {
          level: "debug",
          format: "json",
        },
      };
      const secondary = {
        server: {
          host: "localhost",
          port: 8080,
        },
        logging: {
          level: "info",
        },
      };
      expect(findMissingKeys(base, secondary)).toEqual([
        "server.ssl",
        "logging.format",
      ]);
    });
  });

  describe("multiple file comparison", () => {
    test("comparing base against multiple files with varying missing keys", () => {
      const base = {
        name: "app",
        version: "1.0",
        config: { debug: true, level: 5 },
      };

      const file1 = { name: "app", config: { debug: true } };
      const file2 = {
        name: "app",
        version: "1.0",
        config: { debug: true, level: 5 },
      };
      const file3 = { name: "app" };

      // file1 missing: version, config.level
      expect(findMissingKeys(base, file1)).toEqual(["version", "config.level"]);
      // file2 missing: nothing
      expect(findMissingKeys(base, file2)).toEqual([]);
      // file3 missing: version, config
      expect(findMissingKeys(base, file3)).toEqual(["version", "config"]);
    });

    test("all files have all keys", () => {
      const base = { a: 1, b: { c: 2 } };
      const files = [
        { a: 1, b: { c: 2 } },
        { a: 100, b: { c: 200, extra: 300 } },
        { a: "different", b: { c: "type" } },
      ];

      for (const file of files) {
        expect(findMissingKeys(base, file)).toEqual([]);
      }
    });

    test("all files have same missing keys", () => {
      const base = { required: true, optional: false };
      const files = [{ required: true }, { required: false }, { required: 1 }];

      for (const file of files) {
        expect(findMissingKeys(base, file)).toEqual(["optional"]);
      }
    });

    test("each file missing different keys", () => {
      const base = { a: 1, b: 2, c: 3, d: 4 };

      expect(findMissingKeys(base, { a: 1, b: 2, c: 3 })).toEqual(["d"]);
      expect(findMissingKeys(base, { a: 1, b: 2, d: 4 })).toEqual(["c"]);
      expect(findMissingKeys(base, { a: 1, c: 3, d: 4 })).toEqual(["b"]);
      expect(findMissingKeys(base, { b: 2, c: 3, d: 4 })).toEqual(["a"]);
    });

    test("i18n locale files comparison", () => {
      const baseLocale = {
        common: {
          buttons: { save: "Save", cancel: "Cancel", delete: "Delete" },
          messages: { success: "Success!", error: "Error occurred" },
        },
        pages: {
          home: { title: "Home", welcome: "Welcome" },
          settings: { title: "Settings", theme: "Theme" },
        },
      };

      const frenchLocale = {
        common: {
          buttons: { save: "Sauvegarder", cancel: "Annuler" },
          messages: { success: "Succès!" },
        },
        pages: {
          home: { title: "Accueil" },
        },
      };

      const spanishLocale = {
        common: {
          buttons: { save: "Guardar", cancel: "Cancelar", delete: "Eliminar" },
          messages: { success: "¡Éxito!", error: "Ocurrió un error" },
        },
        pages: {
          home: { title: "Inicio", welcome: "Bienvenido" },
          settings: { title: "Configuración" },
        },
      };

      expect(findMissingKeys(baseLocale, frenchLocale)).toEqual([
        "common.buttons.delete",
        "common.messages.error",
        "pages.home.welcome",
        "pages.settings",
      ]);

      expect(findMissingKeys(baseLocale, spanishLocale)).toEqual([
        "pages.settings.theme",
      ]);
    });

    test("API schema version comparison", () => {
      const v2Schema = {
        user: {
          id: "string",
          email: "string",
          profile: { name: "string", avatar: "string" },
          preferences: { notifications: "boolean", theme: "string" },
        },
      };

      const v1Endpoint = {
        user: {
          id: "string",
          email: "string",
          profile: { name: "string" },
        },
      };

      expect(findMissingKeys(v2Schema, v1Endpoint)).toEqual([
        "user.profile.avatar",
        "user.preferences",
      ]);
    });

    test("empty files array scenario", () => {
      const base = { key: "value" };
      const files: object[] = [];

      // Simulating no files to compare - loop doesn't execute
      const results = files.map((file) => findMissingKeys(base, file));
      expect(results).toEqual([]);
    });

    test("comparing against empty objects", () => {
      const base = { a: 1, b: { c: 2 } };

      expect(findMissingKeys(base, {})).toEqual(["a", "b"]);
      expect(findMissingKeys(base, { a: 1 })).toEqual(["b"]);
      expect(findMissingKeys(base, { a: 1, b: {} })).toEqual(["b.c"]);
    });

    test("deeply nested structure across multiple files", () => {
      const base = {
        level1: {
          level2: {
            level3: {
              level4: { value: "deep" },
            },
          },
        },
      };

      // File with partial nesting
      expect(
        findMissingKeys(base, { level1: { level2: { level3: {} } } }),
      ).toEqual(["level1.level2.level3.level4"]);

      // File with complete structure
      expect(
        findMissingKeys(base, {
          level1: { level2: { level3: { level4: { value: "x" } } } },
        }),
      ).toEqual([]);

      // File missing from level2
      expect(findMissingKeys(base, { level1: { level2: {} } })).toEqual([
        "level1.level2.level3",
      ]);
    });
  });
});
