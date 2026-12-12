import { seriesPages, type SeriesViewId } from '../data/series-navigation.ts';

export const seriesViews = seriesPages.map(({ id, label, href }) => ({
  id,
  label,
  path: href,
}));

export type SeriesView = SeriesViewId;
