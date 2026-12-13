import { ChapterTableInitial } from "@/shared";
import { ChapterTable } from "@/types";
import { chapterApi } from "@/services/api";
import { useApiQuery } from "../useApiQuery";

export const useGetVolume = (RawChapterId: number | string | undefined, UserId: number) => {
    // A term opened without its volume (e.g. from a note saved offline) passes an empty id: skip the lookup.
    const ChapterId = Number(RawChapterId) || 0;
    const { data, loading, error, refetch } = useApiQuery<ChapterTable>(
        async (signal) => (await chapterApi.get(ChapterId, UserId, signal)) ?? ChapterTableInitial,
        [ChapterId, UserId],
        { enabled: ChapterId !== 0 && UserId !== 0, initialData: ChapterTableInitial, cacheKey: `volume.${UserId}.${ChapterId}` },
    );
    return { records: data, loading, error, refetch };
};
