export class NepaliMitiError extends Error {
  constructor(message: string) {
    // Cap message length; callers must never embed untrusted input in it.
    super(typeof message === "string" ? message.slice(0, 500) : "nepali-miti error");
    this.name = new.target.name;
    // Keep instanceof reliable even if consumers transpile to ES5.
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
/** A date whose fields are not a real calendar date. */
export class InvalidDateError extends NepaliMitiError {}
/** A real date outside the supported range. */
export class DateOutOfRangeError extends NepaliMitiError {}
/** Input text does not match the given pattern. */
export class ParseError extends NepaliMitiError {}
/** A format pattern contains an unknown token. */
export class InvalidFormatError extends NepaliMitiError {}
