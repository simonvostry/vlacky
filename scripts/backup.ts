import { config } from 'dotenv';
import { backupProduction } from './collection-backup';
config({ path: '.env.local', quiet: true });
backupProduction().then((file) => console.log('Verified local backup:', file));
