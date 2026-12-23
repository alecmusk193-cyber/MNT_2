import type { Ray } from 'three';
import type { App } from '../ui/app';
import type { World3D } from './world3d';
export function examScene(app: App, world: World3D): void;
export function pickRoomDesk(ray: Ray): { onPick(): void } | undefined;
export function buildExamRoom(material: import('three').Material): import('three').Group;
