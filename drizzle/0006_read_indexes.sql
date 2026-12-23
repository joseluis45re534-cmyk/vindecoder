CREATE INDEX `chat_messages_session_idx` ON `chat_messages` (`session_id`);--> statement-breakpoint
CREATE INDEX `orders_provider_ref_idx` ON `orders` (`provider_ref`);--> statement-breakpoint
CREATE INDEX `reports_vin_idx` ON `reports` (`vin`);