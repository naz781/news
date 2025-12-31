import { createContext, useContext, useState, useCallback } from "react";
// FIX: Only one 'api' import. Assuming it is in your project root or config folder.
import api from "../config/axios"; // This points correctly to your axios.js file

const NewsContext = createContext();

const NewsContextProvider = ({ children }) => {
    const [news, setNews] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const [filters, setFilters] = useState({
        query: "",
        category: "",
        page: 1,
    });

    const fetchNews = useCallback(async (newFilters = {}) => {
        setLoading(true);
        setError(null);

        let nextQuery = newFilters.query !== undefined ? newFilters.query : filters.query;
        let nextCategory = newFilters.category !== undefined ? newFilters.category : filters.category;
        const nextPage = newFilters.page || 1;

        if (newFilters.query && newFilters.query.trim() !== "") {
            nextCategory = "";
        }
        else if (newFilters.category) {
            nextQuery = "";
        }

        setFilters({
            query: nextQuery,
            category: nextCategory,
            page: nextPage
        });

        try {
            const isSearching = nextQuery && nextQuery.trim().length > 0;
            const endpoint = isSearching ? "/search" : "/top-headlines";

            const res = await api.get("/api/news", {
                params: {
                    endpoint: endpoint,
                    page: nextPage,
                    max: 8,
                    lang: "en",
                    // The backend (api/news.js) expects 'q' or 'category'
                    ...(isSearching
                        ? { q: nextQuery }
                        : { category: nextCategory || "general" }
                    ),
                },
            });

            const rawArticles = res.data.articles || [];

            // // --- DEDUPLICATION LOGIC ---
            // const uniqueArticles = rawArticles.filter((article, index, self) =>
            //     index === self.findIndex((a) => (
            //         a.title === article.title || a.url === article.url
            //     ))
            // );
            // --- IMPROVED DEDUPLICATION LOGIC ---
            // Detects same stories from different sources (CNN vs BBC)
            const seenTitles = new Set();
            const uniqueArticles = rawArticles.filter((article) => {
                if (!article.title) return false;

                // Create a "clean" version of the title to compare:
                // 1. Convert to lowercase
                // 2. Remove source branding (text after " - " or " | ")
                // 3. Remove non-alphanumeric characters
                const cleanTitle = article.title
                    .toLowerCase()
                    .split(/ - | \| /)[0]
                    .replace(/[^a-z0-9]/g, "")
                    .trim();

                if (seenTitles.has(cleanTitle)) {
                    return false; // Skip if we've seen this story already
                }

                seenTitles.add(cleanTitle);
                return true;
            });

            setNews(uniqueArticles);
        } catch (err) {
            console.error("Fetch error:", err);
            setError("Failed to fetch news.");
            setNews([]);
        } finally {
            setLoading(false);
        }
    }, [filters]); // Keeping your existing dependency logic

    return (
        <NewsContext.Provider value={{ news, fetchNews, loading, error, filters }}>
            {children}
        </NewsContext.Provider>
    );
};

const useNewsContext = () => useContext(NewsContext);

export { NewsContextProvider, useNewsContext };