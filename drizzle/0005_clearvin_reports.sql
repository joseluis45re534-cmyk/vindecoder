CREATE TABLE `clearvin_reports` (
	`order_ref` text PRIMARY KEY NOT NULL,
	`vin` text NOT NULL,
	`email` text,
	`report_id` text,
	`claimed_at` integer DEFAULT 0 NOT NULL,
	`unclear_attempts` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX `clearvin_reports_vin_idx` ON `clearvin_reports` (`vin`);