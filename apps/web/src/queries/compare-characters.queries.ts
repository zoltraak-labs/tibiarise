import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { CompareCharacters } from "@/models/compare-characters.model";
import { getCharacterData } from "./character-data.queries";

interface UseCompareCharactersProps {
  firstCharacter: string;
  secondCharacter: string;
}

const getCompareCharactersData = async (
  firstCharacter: string,
  secondCharacter: string,
) => {
  const firstCharacterData = await getCharacterData(firstCharacter);
  const secondCharacterData = await getCharacterData(secondCharacter);

  return {
    firstCharacter: firstCharacterData,
    secondCharacter: secondCharacterData,
  };
};

export const useCompareCharacters = ({
  firstCharacter,
  secondCharacter,
}: UseCompareCharactersProps) => {
  const queryClient = useQueryClient();
  return useQuery<CompareCharacters>({
    queryKey: [
      "compareCharacters",
      firstCharacter?.toLowerCase(),
      secondCharacter?.toLowerCase(),
    ],
    queryFn: () =>
      getCompareCharactersData(
        String(firstCharacter).toLowerCase(),
        String(secondCharacter).toLowerCase(),
      ),
    staleTime: 60 * 1000, // 1 minute
    enabled: !!firstCharacter && !!secondCharacter,
    // Swapping sides asks for the same two characters: reuse what is loaded.
    initialData: () => {
      const swapped = queryClient.getQueryData<CompareCharacters>([
        "compareCharacters",
        secondCharacter?.toLowerCase(),
        firstCharacter?.toLowerCase(),
      ]);
      return swapped
        ? {
            firstCharacter: swapped.secondCharacter,
            secondCharacter: swapped.firstCharacter,
          }
        : undefined;
    },
    retry: 1,
  });
};
