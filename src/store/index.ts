import { createFirebaseRoomAdapter } from './firebaseRoomAdapter';
import { createRoomStore } from './roomStore';

export * from './types';
export { createFirebaseRoomAdapter } from './firebaseRoomAdapter';
export { createInMemoryRoomAdapter } from './inMemoryRoomAdapter';
export { createRoomStore } from './roomStore';

export const roomStore = createRoomStore(createFirebaseRoomAdapter());
