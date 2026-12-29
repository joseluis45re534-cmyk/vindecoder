CREATE TABLE `affiliate_commissions` (
	`id` text PRIMARY KEY NOT NULL,
	`affiliate_id` text NOT NULL,
	`plan_id` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`percent` integer NOT NULL,
	`cents` integer NOT NULL,
	`back_cents` integer DEFAULT 0 NOT NULL,
	`sub` text DEFAULT '' NOT NULL,
	`subscription` text,
	`payable_at` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `affiliate_commissions_affiliate_idx` ON `affiliate_commissions` (`affiliate_id`);--> statement-breakpoint
CREATE INDEX `affiliate_commissions_subscription_idx` ON `affiliate_commissions` (`subscription`);--> statement-breakpoint
CREATE TABLE `affiliate_corrections` (
	`id` text PRIMARY KEY NOT NULL,
	`affiliate_id` text NOT NULL,
	`cents` integer NOT NULL,
	`reason` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `affiliate_corrections_affiliate_idx` ON `affiliate_corrections` (`affiliate_id`);--> statement-breakpoint
CREATE TABLE `affiliate_days` (
	`affiliate_id` text NOT NULL,
	`day` text NOT NULL,
	`sub` text DEFAULT '' NOT NULL,
	`clicks` integer DEFAULT 0 NOT NULL,
	`checkouts` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`affiliate_id`, `day`, `sub`)
);
--> statement-breakpoint
CREATE TABLE `affiliate_payouts` (
	`reference` text PRIMARY KEY NOT NULL,
	`affiliate_id` text NOT NULL,
	`cents` integer NOT NULL,
	`paid_to` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `affiliate_payouts_affiliate_idx` ON `affiliate_payouts` (`affiliate_id`);--> statement-breakpoint
CREATE TABLE `affiliates` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`code` text NOT NULL,
	`name` text,
	`status` text DEFAULT 'applied' NOT NULL,
	`once_percent` integer,
	`monthly_percent` integer,
	`website` text,
	`promotes` text,
	`country` text,
	`terms_version` text,
	`paypal` text,
	`paypal_changed_at` text,
	`tax_form_at` text,
	`checked_at` text,
	`note` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `affiliates_email_unique` ON `affiliates` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `affiliates_code_unique` ON `affiliates` (`code`);