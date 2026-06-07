import { Global, Module } from '@nestjs/common';
import { MailService } from './mail.service';

// Global so any service can inject the single MailService without per-module
// wiring — and so only one transporter is ever constructed.
@Global()
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
