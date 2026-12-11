/** Короткий идентификатор, растущий со временем: записи с такими ключами лежат в базе по порядку создания. */
export const newId = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
