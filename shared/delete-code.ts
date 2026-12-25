/** The day the report was received, and the secret its sender made: 20261224-<64 hex digits>. Runs in the browser too. */
export const DELETE_CODE = /^20\d{6}-[0-9a-f]{64}$/;
export const codeDay = (code: string) => code.replace(/^(\d{4})(\d{2})(\d{2}).*$/, '$1-$2-$3');
export const codeSecret = (code: string) => code.slice(9);
/** Days a code works: as long as the report is in the database. */
export const CODE_DAYS = 90;
