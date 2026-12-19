import {
	type DateOptions,
	FormatRegistry,
	type IntegerOptions,
	type NumberOptions,
	type SchemaOptions,
	type TBoolean,
	type TDate,
	type TInteger,
	type TNumber,
	type TSchema,
	Type,
} from "@sinclair/typebox";
import { TransformDecodeCheckError, TransformEncodeCheckError, Value } from "@sinclair/typebox/value";

// Throw TypeBox's typed check errors, not plain `Error`s: a framework decoding a request
// schema (Elysia) rethrows the callback's error after unwrapping TypeBox's decode wrapper,
// and consumers map `TransformDecodeCheckError` to a 400 validation answer — a plain
// `Error` survives that mapping and becomes a 500.
// Validate through TypeBox's interpreter, not `TypeCompiler`: compiled checks call `new Function`
// while schemas are built at module load, which a strict CSP (`script-src` without `'unsafe-eval'`)
// refuses before a browser app can boot.
function throwCheckError(schema: TSchema, value: unknown): never {
	const error = Value.Errors(schema, value).First();
	if (error === undefined) throw new Error("Invalid value");
	throw new TransformDecodeCheckError(schema, value, error);
}

function throwEncodeCheckError(schema: TSchema, value: unknown): never {
	const error = Value.Errors(schema, value).First();
	if (error === undefined) throw new Error("Invalid value");
	throw new TransformEncodeCheckError(schema, value, error);
}

const isLeapYear = (year: number) => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);

const DATE_PATTERN = /^(\d\d\d\d)-(\d\d)-(\d\d)$/;
const DAYS_IN_MONTH = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 31];

const validateDate = (str: string): boolean => {
	const matches = DATE_PATTERN.exec(str);
	if (!matches) return false;
	const year = Number(matches[1]);
	const month = Number(matches[2]);
	const day = Number(matches[3]);
	return month >= 1 && month <= 12 && day >= 1 && day <= (month === 2 && isLeapYear(year) ? 29 : (DAYS_IN_MONTH[month] ?? 0));
};

const TIME_PATTERN = /^(\d\d):(\d\d):(\d\d(?:\.\d+)?)(z|([+-])(\d\d)(?::?(\d\d))?)?$/i;

const getTime = (strictTimeZone: boolean) => {
	return (str: string): boolean => {
		const matches = TIME_PATTERN.exec(str);
		if (!matches) return false;
		const hr = Number(matches[1]);
		const min = Number(matches[2]);
		const sec = Number(matches[3]);
		const tz = matches[4];
		const tzSign = matches[5] === "-" ? -1 : 1;
		const tzH = Number(matches[6] ?? 0);
		const tzM = Number(matches[7] ?? 0);
		if (tzH > 23 || tzM > 59 || (strictTimeZone && !tz)) return false;
		if (hr <= 23 && min <= 59 && sec < 60) return true;
		const utcMin = min - tzM * tzSign;
		const utcHr = hr - tzH * tzSign - (utcMin < 0 ? 1 : 0);
		return (utcHr === 23 || utcHr === -1) && (utcMin === 59 || utcMin === -1) && sec < 61;
	};
};

const parseDateTimeEmptySpace = (str: string) => (str.charCodeAt(str.length - 6) === 32 ? `${str.slice(0, -6)}+${str.slice(-5)}` : str);

const DATE_TIME_SEPARATOR = /t|\s/i;

const getDateTime = (strictTimeZone: boolean) => {
	const time = getTime(strictTimeZone);
	return (str: string): boolean => {
		const dateTime = str.split(DATE_TIME_SEPARATOR);
		const [datePart, timePart] = dateTime;
		return dateTime.length === 2 && datePart !== undefined && timePart !== undefined && validateDate(datePart) && time(timePart);
	};
};

/**
 * The server's `email` format rule, registered on TypeBox below and mirrored by
 * raw `Value.Check` format setup on the server. Requires a dotted domain with
 * at least two labels (so `user@localhost` is refused).
 */
export const EMAIL_PATTERN =
	/^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;

/** True when `value` matches the server's `email` format exactly (no trimming; surrounding whitespace is rejected). */
export function isValidEmail(value: string): boolean {
	return EMAIL_PATTERN.test(value);
}

const NOT_URI_FRAGMENT = /\/|:/;
const URI_PATTERN =
	/^(?:[a-z][a-z0-9+\-.]*:)(?:\/?\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:){0,1}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)|[Vv][0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|(?:[a-z0-9\-._~!$&'()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)(?:\?(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i;

const uri = (str: string) => NOT_URI_FRAGMENT.test(str) && URI_PATTERN.test(str);

const ISO_8601_PATTERN =
	/(\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d\.\d+([+-][0-2]\d:[0-5]\d|Z))|(\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d([+-][0-2]\d:[0-5]\d|Z))|(\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d([+-][0-2]\d:[0-5]\d|Z))/;
const FORMAL_DATE_PATTERN =
	/(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)\s(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s\d{2}\s\d{4}\s\d{2}:\d{2}:\d{2}\sGMT(?:\+|-)\d{4}\s\([^)]+\)/;
const SHORTEN_DATE_PATTERN =
	/^(?:(?:(?:(?:0?[1-9]|[12][0-9]|3[01])[/\s-](?:0?[1-9]|1[0-2])[/\s-](?:19|20)\d{2})|(?:(?:19|20)\d{2}[/\s-](?:0?[1-9]|1[0-2])[/\s-](?:0?[1-9]|[12][0-9]|3[01]))))(?:\s(?:1[012]|0?[1-9]):[0-5][0-9](?::[0-5][0-9])?(?:\s[AP]M)?)?$/;
const QUOTES_PATTERN = /"/g;

const validateDateTime = getDateTime(true);

if (!FormatRegistry.Has("date")) {
	FormatRegistry.Set("date", (value) => {
		const temp = parseDateTimeEmptySpace(value).replace(QUOTES_PATTERN, "");
		if (ISO_8601_PATTERN.test(temp) || FORMAL_DATE_PATTERN.test(temp) || SHORTEN_DATE_PATTERN.test(temp) || validateDate(temp)) {
			const date = new Date(temp);
			if (!Number.isNaN(date.getTime())) return true;
		}
		return false;
	});
}

if (!FormatRegistry.Has("date-time")) {
	FormatRegistry.Set("date-time", (value) => {
		const temp = value.replace(QUOTES_PATTERN, "");
		if (ISO_8601_PATTERN.test(temp) || FORMAL_DATE_PATTERN.test(temp) || SHORTEN_DATE_PATTERN.test(temp) || validateDateTime(temp)) {
			const date = new Date(temp);
			if (!Number.isNaN(date.getTime())) return true;
		}
		return false;
	});
}

if (!FormatRegistry.Has("email")) {
	FormatRegistry.Set("email", (value) => EMAIL_PATTERN.test(value));
}

if (!FormatRegistry.Has("uri")) {
	FormatRegistry.Set("uri", uri);
}

if (!FormatRegistry.Has("numeric")) {
	FormatRegistry.Set("numeric", (value) => !!value && !Number.isNaN(+value));
}

if (!FormatRegistry.Has("integer")) {
	FormatRegistry.Set("integer", (value) => !!value && Number.isInteger(+value));
}

if (!FormatRegistry.Has("boolean")) {
	FormatRegistry.Set("boolean", (value) => value === "true" || value === "false");
}

const Nullable = <T extends TSchema>(schema: T, options?: SchemaOptions) => Type.Union([schema, Type.Null()], options);

function Numeric(property?: NumberOptions): TNumber;
function Numeric(property?: NumberOptions): TSchema {
	// The $id belongs to the outer transform only: a nested schema with the same $id duplicates the
	// named schema (and makes a compiled check of it reference itself).
	const { $id: _outerId, ...inner } = property ?? {};
	const schema = Type.Number(inner);
	return Type.Transform(Type.Union([Type.String({ format: "numeric", default: 0 }), Type.Number(inner)], property))
		.Decode((value) => {
			const number = +value;
			if (Number.isNaN(number)) return value;
			if (property && !Value.Check(schema, number)) {
				throwCheckError(schema, number);
			}
			return number;
		})
		.Encode((value) => value);
}

function IntegerString(property?: IntegerOptions): TInteger;
function IntegerString(property?: IntegerOptions): TSchema {
	const { $id: _outerId, ...inner } = property ?? {};
	const schema = Type.Integer(inner);
	return Type.Transform(Type.Union([Type.String({ format: "integer", default: 0 }), Type.Integer(inner)], property))
		.Decode((value) => {
			const number = +value;
			if (!Value.Check(schema, number)) {
				throwCheckError(schema, number);
			}
			return number;
		})
		.Encode((value) => value);
}

function DateType(property?: DateOptions): TDate;
function DateType(property?: DateOptions): TSchema {
	const { $id: _outerId, ...inner } = property ?? {};
	const schema = Type.Date(inner);
	const defaultValue: unknown = property?.default;
	const defaultDate =
		typeof defaultValue === "string" || typeof defaultValue === "number" || defaultValue instanceof Date
			? new Date(defaultValue)
			: undefined;
	return Type.Transform(
		Type.Union(
			[
				Type.Date(inner),
				Type.String({ format: "date-time", default: defaultDate?.toISOString() }),
				Type.String({ format: "date", default: defaultDate?.toISOString() }),
				Type.Number({ default: defaultDate?.getTime() }),
			],
			property,
		),
	)
		.Decode((value) => {
			if (typeof value === "number") {
				const date = new Date(value);
				if (!Value.Check(schema, date)) {
					throwCheckError(schema, date);
				}
				return date;
			}
			if (value instanceof Date) return value;
			const date = new Date(parseDateTimeEmptySpace(value));
			if (Number.isNaN(date.getTime())) {
				throwCheckError(schema, date);
			}
			if (!Value.Check(schema, date)) {
				throwCheckError(schema, date);
			}
			return date;
		})
		.Encode((value: unknown) => {
			if (value instanceof Date) return value.toISOString();
			if (typeof value === "string") {
				const parsed = new Date(parseDateTimeEmptySpace(value));
				if (Number.isNaN(parsed.getTime())) {
					throwEncodeCheckError(schema, parsed);
				}
				return parsed.toISOString();
			}
			if (!Value.Check(schema, value)) {
				throwEncodeCheckError(schema, value);
			}
			return value;
		});
}

function BooleanString(property?: SchemaOptions): TBoolean;
function BooleanString(property?: SchemaOptions): TSchema {
	const { $id: _outerId, ...inner } = property ?? {};
	const schema = Type.Boolean(inner);
	return Type.Transform(Type.Union([Type.Boolean(inner), Type.String({ format: "boolean", default: false })], property))
		.Decode((value) => {
			if (typeof value === "string") return value === "true";
			const rawValue: unknown = value;
			if (rawValue !== undefined && !Value.Check(schema, rawValue)) {
				throwCheckError(schema, rawValue);
			}
			return value;
		})
		.Encode((value) => value);
}

// `t.Integer` stays the plain TypeBox integer (the wire type); the string-accepting
// transform for query values is `t.IntegerString`. `Numeric`, `Date` and
// `BooleanString` are likewise request-only transforms — never use them in a
// response schema, whose static type must match the JSON actually sent.
export const t = Object.assign({}, Type, { Nullable, Numeric, IntegerString, Date: DateType, BooleanString });
