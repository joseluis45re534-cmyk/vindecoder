CREATE TABLE `followup_mails` (
	`id` text PRIMARY KEY NOT NULL,
	`followup_id` text NOT NULL,
	`round_at` integer NOT NULL,
	`kind` text NOT NULL,
	`vin` text NOT NULL,
	`asked_at` integer NOT NULL,
	`refused` integer DEFAULT 0 NOT NULL,
	`sent_at` integer,
	`clicked_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `followup_mails_once` ON `followup_mails` (`followup_id`,`round_at`,`kind`);--> statement-breakpoint
CREATE INDEX `followup_mails_sent_idx` ON `followup_mails` (`sent_at`);--> statement-breakpoint
CREATE TABLE `followups` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`vin` text NOT NULL,
	`car` text NOT NULL,
	`round_at` integer NOT NULL,
	`state` text DEFAULT 'waiting' NOT NULL,
	`ended_why` text,
	`step` text DEFAULT 'findings' NOT NULL,
	`checkout` text,
	`plan_id` text,
	`next_at` integer,
	`lease_until` integer DEFAULT 0 NOT NULL,
	`offer_until` integer,
	`bought_order` text,
	`blocked_at` integer,
	`consent_at` integer NOT NULL,
	`consent_version` text NOT NULL,
	`consent_mode` text NOT NULL,
	`country` text NOT NULL,
	`site` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `followups_email_unique` ON `followups` (`email`);--> statement-breakpoint
CREATE INDEX `followups_next_idx` ON `followups` (`next_at`);