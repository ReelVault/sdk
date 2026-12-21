import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import {
	type AdminCreateAnnouncement,
	AdminCreateAnnouncementSchema,
	type AdminUpdateAnnouncement,
	AdminUpdateAnnouncementSchema,
	type Announcement,
	AnnouncementSchema,
} from "./announcement";

/**
 * The announcement is published by the server at `GET /announcement` and
 * written by an administrator. Both shapes must stay compatible with servers
 * that do not know the banner yet.
 */

// Compile-time assignments: these fail `check-types` if the public types drift
// away from the schemas.
const announcement: Announcement = {
	id: "announcement-1",
	title: "Scheduled maintenance",
	message: "ReelVault will be unavailable between 02:00 and 03:00 UTC.",
	link: "/status",
	level: "warning",
	active: true,
	updatedAt: "2026-11-29T09:00:00.000Z",
};

const createBody: AdminCreateAnnouncement = {
	title: "Scheduled maintenance",
	message: "ReelVault will be unavailable between 02:00 and 03:00 UTC.",
	link: "/status",
	level: "warning",
	active: true,
};

const updateBody: AdminUpdateAnnouncement = { active: false };

describe("announcement", () => {
	test("a published announcement carries its identity, text, level and ISO timestamp", () => {
		expect(Value.Check(AnnouncementSchema, announcement)).toBe(true);
		expect(Value.Check(AnnouncementSchema, { ...announcement, link: undefined })).toBe(true);
		for (const level of ["info", "warning", "critical"]) {
			expect(Value.Check(AnnouncementSchema, { ...announcement, level })).toBe(true);
		}
	});

	test("a missing field, unknown level or malformed timestamp is refused", () => {
		const { link: _link, ...withoutLink } = announcement;
		expect(Value.Check(AnnouncementSchema, withoutLink)).toBe(true);

		for (const key of ["id", "title", "message", "level", "active", "updatedAt"] as const) {
			const { [key]: _omitted, ...incomplete } = announcement;
			expect(Value.Check(AnnouncementSchema, incomplete)).toBe(false);
		}
		expect(Value.Check(AnnouncementSchema, { ...announcement, level: "notice" })).toBe(false);
		expect(Value.Check(AnnouncementSchema, { ...announcement, active: "true" })).toBe(false);
		expect(Value.Check(AnnouncementSchema, { ...announcement, updatedAt: "not-a-date" })).toBe(false);
		expect(Value.Check(AnnouncementSchema, { ...announcement, link: 42 })).toBe(false);
	});
});

describe("admin announcement writes", () => {
	test("a create body carries the editable fields and no server-owned ones", () => {
		expect(Value.Check(AdminCreateAnnouncementSchema, createBody)).toBe(true);
		expect(Value.Check(AdminCreateAnnouncementSchema, { ...createBody, link: null })).toBe(true);
		const { link: _link, ...withoutLink } = createBody;
		expect(Value.Check(AdminCreateAnnouncementSchema, withoutLink)).toBe(true);
	});

	test("empty text, unknown levels and server-owned fields are refused", () => {
		expect(Value.Check(AdminCreateAnnouncementSchema, { ...createBody, title: "" })).toBe(false);
		expect(Value.Check(AdminCreateAnnouncementSchema, { ...createBody, message: "" })).toBe(false);
		expect(Value.Check(AdminCreateAnnouncementSchema, { ...createBody, level: "notice" })).toBe(false);
		expect(Value.Check(AdminCreateAnnouncementSchema, { ...createBody, id: "announcement-1" })).toBe(false);
		expect(Value.Check(AdminCreateAnnouncementSchema, { ...createBody, updatedAt: announcement.updatedAt })).toBe(false);
	});

	test("an update body may change a single field or clear the link", () => {
		expect(Value.Check(AdminUpdateAnnouncementSchema, updateBody)).toBe(true);
		expect(Value.Check(AdminUpdateAnnouncementSchema, {})).toBe(true);
		expect(Value.Check(AdminUpdateAnnouncementSchema, { link: null })).toBe(true);
		expect(Value.Check(AdminUpdateAnnouncementSchema, { level: "critical" })).toBe(true);
		expect(Value.Check(AdminUpdateAnnouncementSchema, { active: "false" })).toBe(false);
	});
});

describe("announcement resource", () => {
	test("the public read returns a valid announcement", () => {
		expect(Value.Check(AnnouncementSchema, announcement)).toBe(true);
	});

	test("a malformed announcement is invalid", () => {
		expect(Value.Check(AnnouncementSchema, { ...announcement, level: "notice" })).toBe(false);
		expect(Value.Check(AnnouncementSchema, 42)).toBe(false);
	});
});
