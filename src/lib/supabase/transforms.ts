/**
 * Field name transformations between TypeScript (camelCase) and PostgreSQL (snake_case)
 * 
 * PostgreSQL convention: snake_case (user_id, created_at, venue_id)
 * TypeScript convention: camelCase (userId, createdAtUtc, venueId)
 */

/**
 * Convert camelCase to snake_case
 */
function toSnakeCase(str: string): string {
  return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

/**
 * Convert snake_case to camelCase
 */
function toCamelCase(str: string): string {
  return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
}

/**
 * Transform object keys from camelCase to snake_case for database insertion
 */
export function toDatabase<T extends Record<string, any>>(obj: T): Record<string, any> {
  const result: Record<string, any> = {};
  
  for (const [key, value] of Object.entries(obj)) {
    // Skip undefined values
    if (value === undefined) continue;
    
    // Handle special case mappings
    const dbKey = keyMappings.tsToDb[key] || toSnakeCase(key);
    
    // Handle nested objects (but not arrays or null)
    if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
      result[dbKey] = toDatabase(value);
    } else {
      result[dbKey] = value;
    }
  }
  
  return result;
}

/**
 * Transform object keys from snake_case to camelCase after database retrieval
 */
export function fromDatabase<T = any>(obj: Record<string, any> | null): T | null {
  if (!obj) return null;
  
  const result: Record<string, any> = {};
  
  for (const [key, value] of Object.entries(obj)) {
    // Handle special case mappings
    const tsKey = keyMappings.dbToTs[key] || toCamelCase(key);
    
    // Handle nested objects (but not arrays or null)
    if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
      result[tsKey] = fromDatabase(value);
    } else {
      result[tsKey] = value;
    }
  }
  
  return result as T;
}

/**
 * Transform array of objects from database
 */
export function fromDatabaseArray<T = any>(rows: Record<string, any>[] | null): T[] {
  if (!rows) return [];
  return rows.map(row => fromDatabase<T>(row)!);
}

/**
 * Special case field name mappings that don't follow simple camelCase/snake_case conversion
 */
const keyMappings = {
  // TypeScript to Database
  tsToDb: {
    // Timestamp fields - TypeScript uses 'createdAtUtc', 'updatedAtUtc', database uses 'created_at', 'updated_at'
    createdAtUtc: 'created_at',
    updatedAtUtc: 'updated_at',
    issuedAtUtc: 'issued_at',
    
    // Event date field
    date: 'event_date',
    
    // Add other special mappings here as needed
  } as Record<string, string>,
  
  // Database to TypeScript
  dbToTs: {
    created_at: 'createdAtUtc',
    updated_at: 'updatedAtUtc',
    issued_at: 'issuedAtUtc',
    event_date: 'date',
    
    // Add reverse mappings
  } as Record<string, string>,
};

/**
 * Prepare object for database insertion - removes auto-generated fields
 */
export function prepareForInsert<T extends Record<string, any>>(
  obj: T,
  options: { keepId?: boolean } = {}
): Omit<T, 'id' | 'created_at' | 'updated_at'> {
  const { id, createdAtUtc, updatedAtUtc, created_at, updated_at, ...rest } = obj;
  
  // Keep ID if explicitly requested (for upserts)
  if (options.keepId && (id || obj.id)) {
    return { ...(id ? { id } : {}), ...rest } as any;
  }
  
  return rest as any;
}
