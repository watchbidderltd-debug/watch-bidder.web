import { Injectable, BadRequestException } from '@nestjs/common';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { SETTINGS_REGISTRY } from './settings-registry';

@Injectable()
export class AdminSettingsService {
  constructor(private platformSettings: PlatformSettingsService) {}

  async getSettings(): Promise<Record<string, string>> {
    return this.platformSettings.listAll();
  }

  getSettingsSchema() {
    return SETTINGS_REGISTRY;
  }

  async setSetting(key: string, value: string): Promise<void> {
    if (!SETTINGS_REGISTRY.some((s) => s.key === key)) {
      throw new BadRequestException(`Unknown setting key: ${key}`);
    }
    const def = SETTINGS_REGISTRY.find((s) => s.key === key)!;
    const n = Number(value);
    if (Number.isNaN(n)) {
      throw new BadRequestException(`Value for ${key} must be numeric`);
    }
    if (n < def.min || n > def.max) {
      throw new BadRequestException(
        `Value for ${key} must be between ${def.min} and ${def.max}`,
      );
    }
    await this.platformSettings.set(key, value);
  }
}
