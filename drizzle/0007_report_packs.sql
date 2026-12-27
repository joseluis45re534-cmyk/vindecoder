CREATE TABLE `report_packs` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`plan_id` text NOT NULL,
	`reports` integer NOT NULL,
	`amount_cents` integer NOT NULL,
	`refunded` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `report_packs_email_idx` ON `report_packs` (`email`);--> statement-breakpoint
ALTER TABLE `orders` ADD `pack_id` text;--> statement-breakpoint
CREATE INDEX `orders_pack_id_idx` ON `orders` (`pack_id`);