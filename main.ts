#!/usr/bin/env bun

/**
 * JSON Compare CLI Tool
 * Compares JSON files against a base file and reports missing keys
 * Usage: bun run index.ts <base.json> <file1.json> [file2.json] ...
 */

type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];
interface JsonObject {
  [key: string]: JsonValue;
}

export function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function findMissingKeys(
  base: unknown,
  secondary: unknown,
  path = "",
): string[] {
  const missingKeys: string[] = [];

  if (!isObject(base)) {
    return missingKeys;
  }

  for (const key of Object.keys(base)) {
    const currentPath = path ? `${path}.${key}` : key;
    const baseValue = base[key];
    const secondaryValue = isObject(secondary) ? secondary[key] : undefined;

    if (secondaryValue === undefined) {
      missingKeys.push(currentPath);
    } else if (isObject(baseValue)) {
      // Recursively check nested objects
      missingKeys.push(
        ...findMissingKeys(baseValue, secondaryValue, currentPath),
      );
    }
  }

  return missingKeys;
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.error(
      "Usage: json-compare <base.json> <file1.json> [file2.json] ...",
    );
    console.error(
      "\nCompares JSON files against a base file and reports missing keys.",
    );
    process.exit(1);
  }

  const [basePath, ...filePaths] = args;

  try {
    const baseFile = Bun.file(basePath!);

    if (!(await baseFile.exists())) {
      console.error(`Error: Base file not found: ${basePath}`);
      process.exit(1);
    }

    const baseJson = await baseFile.json();
    let hasAnyMissing = false;

    for (const filePath of filePaths) {
      const file = Bun.file(filePath);

      if (!(await file.exists())) {
        console.error(`Error: File not found: ${filePath}`);
        continue;
      }

      const fileJson = await file.json();
      const missingKeys = findMissingKeys(baseJson, fileJson);

      console.log(`\n📄 ${filePath}`);

      if (missingKeys.length === 0) {
        console.log("   ✓ No missing keys");
      } else {
        hasAnyMissing = true;
        console.log(`   ✗ ${missingKeys.length} missing key(s):`);
        for (const key of missingKeys) {
          console.log(`     • ${key}`);
        }
      }
    }

    if (!hasAnyMissing) {
      console.log("\n✓ All files contain all keys from the base file.");
    }
  } catch (error) {
    if (error instanceof SyntaxError) {
      console.error("Error: Invalid JSON in one of the files");
    } else {
      console.error("Error:", error instanceof Error ? error.message : error);
    }
    process.exit(1);
  }
}

// Only run main when executed directly, not when imported
if (import.meta.main) {
  main();
}
