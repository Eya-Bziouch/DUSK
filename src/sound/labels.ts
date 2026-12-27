import { CloudRain, Waves, Wind, AudioWaveform } from 'lucide-react';
import type { AmbientSound } from '../../shared/types';

export const SOUND_INFO: Record<AmbientSound, { label: string; icon: typeof Wind }> = {
  rain: { label: 'Rain', icon: CloudRain },
  brown: { label: 'Brown noise', icon: AudioWaveform },
  waves: { label: 'Ocean waves', icon: Waves },
  wind: { label: 'Wind', icon: Wind },
};
