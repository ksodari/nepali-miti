export class NepaliMitiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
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
