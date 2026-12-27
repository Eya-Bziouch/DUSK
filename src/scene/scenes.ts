import type { ComponentType } from 'react';
import type { SceneName } from '../../shared/types';
import { CandleRoom } from './CandleRoom';
import { FlowerGarden } from './FlowerGarden';
import { Igloo } from './Igloo';
import { NightDesk } from './NightDesk';
import type { SceneProps } from './stage';

export const SCENE_DRAWINGS: Record<SceneName, ComponentType<SceneProps>> = { desk: NightDesk, igloo: Igloo, garden: FlowerGarden, candles: CandleRoom };
export const SCENE_LABELS: Record<SceneName, string> = { desk: 'Night desk', igloo: 'Snowy igloo', garden: 'Flower garden', candles: 'Candle room' };
