CREATE TABLE `check_in` (
	`id` text PRIMARY KEY,
	`registration_id` text NOT NULL,
	`list` text NOT NULL,
	`door` text NOT NULL,
	`scanned_at` integer NOT NULL,
	`received_at` integer NOT NULL,
	`staff_id` text DEFAULT '' NOT NULL,
	`undone_at` integer,
	CONSTRAINT `fk_check_in_registration_id_registration_id_fk` FOREIGN KEY (`registration_id`) REFERENCES `registration`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `choice` (
	`seq` integer PRIMARY KEY AUTOINCREMENT,
	`registration_id` text NOT NULL,
	`session_id` text NOT NULL,
	`state` text NOT NULL,
	`shadow` integer DEFAULT false NOT NULL,
	`moved_up_at` integer,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_choice_registration_id_registration_id_fk` FOREIGN KEY (`registration_id`) REFERENCES `registration`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_choice_session_id_program_session_id_fk` FOREIGN KEY (`session_id`) REFERENCES `program_session`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `email` (
	`seq` integer PRIMARY KEY AUTOINCREMENT,
	`id` text NOT NULL UNIQUE,
	`kind` text NOT NULL,
	`priority` integer NOT NULL,
	`to_address` text NOT NULL,
	`registration_id` text,
	`message_id` text,
	`subject` text NOT NULL,
	`html` text NOT NULL,
	`text` text NOT NULL,
	`state` text NOT NULL,
	`error` text DEFAULT '' NOT NULL,
	`claimed_at` integer,
	`sent_at` integer,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `email_day` (
	`day` text PRIMARY KEY,
	`count` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `invitation` (
	`id` text PRIMARY KEY,
	`token_hash` text NOT NULL UNIQUE,
	`email` text NOT NULL,
	`role` text NOT NULL,
	`invited_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`accepted_at` integer
);
--> statement-breakpoint
CREATE TABLE `member` (
	`email` text PRIMARY KEY,
	`role` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `message` (
	`id` text PRIMARY KEY,
	`audience` text NOT NULL,
	`subject` text NOT NULL,
	`body` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `program_session` (
	`id` text PRIMARY KEY,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`topic` text,
	`level` text DEFAULT 'everyone' NOT NULL,
	`room_id` text NOT NULL,
	`starts_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	`seats` integer,
	`photo` text DEFAULT '' NOT NULL,
	`link` text DEFAULT '' NOT NULL,
	`link_label` text DEFAULT '' NOT NULL,
	`updated_at` integer DEFAULT 0 NOT NULL,
	CONSTRAINT `fk_program_session_room_id_room_id_fk` FOREIGN KEY (`room_id`) REFERENCES `room`(`id`)
);
--> statement-breakpoint
CREATE TABLE `rate_limit` (
	`key` text PRIMARY KEY,
	`count` integer NOT NULL,
	`resets_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `registration` (
	`seq` integer PRIMARY KEY AUTOINCREMENT,
	`id` text NOT NULL UNIQUE,
	`group_id` text NOT NULL,
	`token` text NOT NULL UNIQUE,
	`code` text NOT NULL UNIQUE,
	`name` text NOT NULL,
	`badge_name` text NOT NULL,
	`email` text,
	`contact_email` text NOT NULL,
	`ticket_type` text NOT NULL,
	`status` text NOT NULL,
	`shadow_of` text,
	`diet` text NOT NULL,
	`diet_note` text DEFAULT '' NOT NULL,
	`access` text NOT NULL,
	`access_note` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`source` text DEFAULT 'site' NOT NULL,
	`sample` integer DEFAULT false NOT NULL,
	`printed_at` integer,
	`canceled_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `room` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `session_speaker` (
	`session_id` text NOT NULL,
	`speaker_id` text NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	CONSTRAINT `session_speaker_pk` PRIMARY KEY(`session_id`, `speaker_id`),
	CONSTRAINT `fk_session_speaker_session_id_program_session_id_fk` FOREIGN KEY (`session_id`) REFERENCES `program_session`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_session_speaker_speaker_id_speaker_id_fk` FOREIGN KEY (`speaker_id`) REFERENCES `speaker`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `setting` (
	`key` text PRIMARY KEY,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `speaker` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`place` text DEFAULT '' NOT NULL,
	`bio` text NOT NULL,
	`photo` text DEFAULT '' NOT NULL,
	`photo_alt` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `check_in_list_idx` ON `check_in` (`list`,`registration_id`,`scanned_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `choice_once_idx` ON `choice` (`registration_id`,`session_id`);--> statement-breakpoint
CREATE INDEX `choice_session_idx` ON `choice` (`session_id`,`state`);--> statement-breakpoint
CREATE INDEX `email_state_idx` ON `email` (`state`,`priority`,`seq`);--> statement-breakpoint
CREATE INDEX `email_message_idx` ON `email` (`message_id`);--> statement-breakpoint
CREATE INDEX `program_session_starts_idx` ON `program_session` (`starts_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `registration_email_live_idx` ON `registration` (`email`) WHERE email IS NOT NULL AND status <> 'canceled' AND shadow_of IS NULL;--> statement-breakpoint
CREATE INDEX `registration_status_idx` ON `registration` (`status`,`shadow_of`);--> statement-breakpoint
CREATE INDEX `registration_group_idx` ON `registration` (`group_id`);--> statement-breakpoint
CREATE INDEX `session_speaker_speaker_idx` ON `session_speaker` (`speaker_id`);