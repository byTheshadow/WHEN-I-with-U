import db from '../db';

export const WINTER_ATMOSPHERE_SETTING_KEY = 'winterAtmosphereEnabled';
export const WINTER_ATMOSPHERE_CHANGE_EVENT = 'winter-atmosphere-setting-changed';

export const isWinterAtmosphereSeason = (date = new Date()) => {
  const month = date.getMonth();
  return month === 11 || month === 0 || month === 1;
};

export const getWinterAtmosphereEnabled = async () => {
  try {
    const setting = await db.settings.get(WINTER_ATMOSPHERE_SETTING_KEY);
    return setting?.value !== false;
  } catch (error) {
    console.warn('Winter atmosphere setting read failed; using the default.', error);
    return true;
  }
};

export const setWinterAtmosphereEnabled = async (enabled) => {
  const value = Boolean(enabled);
  await db.settings.put({
    key: WINTER_ATMOSPHERE_SETTING_KEY,
    value,
  });

  window.dispatchEvent(new CustomEvent(WINTER_ATMOSPHERE_CHANGE_EVENT, {
    detail: { enabled: value },
  }));

  return value;
};
