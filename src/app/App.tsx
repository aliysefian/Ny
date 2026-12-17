import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import { Layout } from '@/components/layout/Layout'
import HomePage from '@/pages/HomePage'

const page = <T extends { default: React.ComponentType }>(load: () => Promise<T>) => lazy(load)

const CoursesPage = page(() => import('@/pages/CoursesPage'))
const CoursePage = page(() => import('@/pages/CoursePage'))
const ModulePage = page(() => import('@/pages/ModulePage'))
const VideosPage = page(() => import('@/pages/VideosPage'))
const VideoPage = page(() => import('@/pages/VideoPage'))
const QuestionsPage = page(() => import('@/pages/QuestionsPage'))
const QuestionSetPage = page(() => import('@/pages/QuestionSetPage'))
const QuestionPage = page(() => import('@/pages/QuestionPage'))
const ExercisesPage = page(() => import('@/pages/ExercisesPage'))
const ExercisePage = page(() => import('@/pages/ExercisePage'))
const QuizzesPage = page(() => import('@/pages/QuizzesPage'))
const QuizPage = page(() => import('@/pages/QuizPage'))
const ResourcesPage = page(() => import('@/pages/ResourcesPage'))
const ProjectsPage = page(() => import('@/pages/ProjectsPage'))
const ProjectPage = page(() => import('@/pages/ProjectPage'))
const ToolsPage = page(() => import('@/pages/ToolsPage'))
const ToolPage = page(() => import('@/pages/ToolPage'))
const AnnouncementsPage = page(() => import('@/pages/AnnouncementsPage'))
const SearchPage = page(() => import('@/pages/SearchPage'))
const MyLearningPage = page(() => import('@/pages/MyLearningPage'))
const AboutPage = page(() => import('@/pages/AboutPage'))
const HelpPage = page(() => import('@/pages/HelpPage'))
const NotFoundPage = page(() => import('@/pages/NotFoundPage'))

/** Router base derived from Vite's `base` ("/" → none, "/repo/" → "/repo"). */
export const routerBasename = import.meta.env.BASE_URL.replace(/\/+$/, '')

/** All routes, without a router: the browser wraps them in BrowserRouter, the prerenderer in StaticRouter, tests in MemoryRouter. */
export function AppRoutes() {
  return (
    <Suspense fallback={<div className="min-h-dvh" role="status" aria-label="در حال بارگذاری" />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="courses" element={<CoursesPage />} />
          <Route path="courses/:grade" element={<CoursesPage />} />
          <Route path="courses/:grade/:course" element={<CoursePage />} />
          <Route path="courses/:grade/:course/:module/:lesson?" element={<ModulePage />} />
          <Route path="videos" element={<VideosPage />} />
          <Route path="videos/:video" element={<VideoPage />} />
          <Route path="questions" element={<QuestionsPage />} />
          <Route path="questions/:set" element={<QuestionSetPage />} />
          <Route path="questions/:set/:question" element={<QuestionPage />} />
          <Route path="exercises" element={<ExercisesPage />} />
          <Route path="exercises/:exercise" element={<ExercisePage />} />
          <Route path="quizzes" element={<QuizzesPage />} />
          <Route path="quizzes/:quiz" element={<QuizPage />} />
          <Route path="resources" element={<ResourcesPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:project" element={<ProjectPage />} />
          <Route path="tools" element={<ToolsPage />} />
          <Route path="tools/:tool" element={<ToolPage />} />
          <Route path="announcements" element={<AnnouncementsPage />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="my-learning" element={<MyLearningPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="help" element={<HelpPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}

/** Real URLs (no #): every page has its own prerendered HTML file, see scripts/prerender.ts. */
export function App() {
  return (
    <BrowserRouter basename={routerBasename || undefined}>
      <AppRoutes />
    </BrowserRouter>
  )
}
