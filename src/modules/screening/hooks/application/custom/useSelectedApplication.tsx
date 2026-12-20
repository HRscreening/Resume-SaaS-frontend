import {
    createContext,
    useState,
    useCallback,
    useContext,
    ReactNode,
    useEffect,
} from "react";
import { getLocalStorage, setLocalStorage } from "@/utils/localStorage";


type SelectedApplicationsContextType = {
    screening_id: string;
    selectedApplications: Set<string>;
    showSelectedOnly: boolean;
    setShowSelectedOnly: (value: boolean) => void;
    toggleSelection: (applicationId: string) => void;
    isSelected: (applicationId: string) => boolean;
    clearSelection: () => void;
    togglePageSelection: (
        applicationIds: string[],
        select: boolean
    ) => void;
};

const SelectedApplicationsContext =
    createContext<SelectedApplicationsContextType | null>(null);

export function SelectedApplicationsProvider({
    screening_id,
    children,
}: {
    screening_id: string;
    children: ReactNode;
}) {

    const [showSelectedOnly, setShowSelectedOnly] = useState(false);
    const storageKey = `job:selected-application-ids:${screening_id}`;

    const [selectedApplications, setSelectedApplications] = useState<Set<string>>((
        () => {
            const stored = getLocalStorage<string[]>(storageKey, []);
            return new Set(stored);
        }
    ));

    // Persist selected candidates to localStorage whenever they change
    useEffect(() => {
        setLocalStorage(storageKey, [...selectedApplications]);
    }, [selectedApplications, storageKey]);


    const toggleSelection = useCallback((applicationId: string) => {
        setSelectedApplications(prev => {
            const next = new Set(prev);

            if (next.has(applicationId)) {
                next.delete(applicationId);
            } else {
                next.add(applicationId);
            }

            return next;
        });
    }, []);

    const isSelected = useCallback(
        (applicationId: string) =>
            selectedApplications.has(applicationId),
        [selectedApplications]
    );

    const clearSelection = useCallback(() => {
        setSelectedApplications(new Set());
    }, []);

    const togglePageSelection = useCallback(
        (applicationIds: string[], select: boolean) => {
            setSelectedApplications(prev => {
                const next = new Set(prev);

                applicationIds.forEach(id => {
                    if (select) {
                        next.add(id);
                    } else {
                        next.delete(id);
                    }
                });

                return next;
            });
        },
        []
    );

    return (
        <SelectedApplicationsContext.Provider
            value={{
                screening_id,
                selectedApplications,
                showSelectedOnly,
                setShowSelectedOnly,
                toggleSelection,
                isSelected,
                clearSelection,
                togglePageSelection,
            }}
        >
            {children}
        </SelectedApplicationsContext.Provider>
    );
}




export function useSelectedApplications() {
    const context = useContext(SelectedApplicationsContext);

    if (!context) {
        throw new Error(
            "useSelectedApplications must be used inside SelectedApplicationsProvider"
        );
    }

    return context;
}