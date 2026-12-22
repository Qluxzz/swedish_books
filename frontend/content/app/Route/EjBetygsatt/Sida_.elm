module Route.EjBetygsatt.Sida_ exposing (Model, Msg, RouteParams, route, Data, ActionData)

{-|

@docs Model, Msg, RouteParams, route, Data, ActionData

-}

import BackendTask
import BackendTask.Custom
import Book
import FatalError
import Head
import Html
import Html.Attributes
import Json.Decode
import Json.Encode
import PageSelector
import PagesMsg
import Route
import RouteBuilder
import RouteLinks
import Shared
import Time exposing (Month(..))
import View


type alias Model =
    {}


type alias Msg =
    ()


type alias RouteParams =
    { sida : String }


route : RouteBuilder.StatelessRoute RouteParams Data ActionData
route =
    RouteBuilder.preRender
        { data = data, pages = pages, head = head }
        |> RouteBuilder.buildNoState
            { view = view }


type alias Data =
    { titles : List Book.Book, pages : Int }


type alias ActionData =
    BackendTask.BackendTask FatalError.FatalError (List RouteParams)


data : RouteParams -> BackendTask.BackendTask FatalError.FatalError Data
data routeParams =
    BackendTask.map2 Data
        (BackendTask.Custom.run "getUnratedTitles"
            (Json.Encode.int (String.toInt routeParams.sida |> Maybe.withDefault 0))
            (Json.Decode.list Book.decode)
        )
        (BackendTask.Custom.run "getUnratedTitlesPageCount"
            Json.Encode.null
            Json.Decode.int
        )
        |> BackendTask.allowFatal


head : RouteBuilder.App Data ActionData RouteParams -> List Head.Tag
head app =
    []


view :
    RouteBuilder.App Data ActionData RouteParams
    -> Shared.Model
    -> View.View (PagesMsg.PagesMsg Msg)
view app shared =
    let
        currentPage =
            String.toInt app.routeParams.sida
                |> Maybe.withDefault 0

        title =
            "Visar alla ej betygsatta böcker (Sida " ++ app.routeParams.sida ++ " av " ++ String.fromInt app.data.pages ++ ")"
    in
    { title = title
    , body =
        [ Html.h2 [] [ Html.text title ]
        , Html.section []
            [ Html.div
                [ Html.Attributes.class "book-grid" ]
                (List.map (Book.view RouteLinks.linkBuilders { linkToAuthor = True, linkToYear = True, linkToTitle = True }) app.data.titles)
            ]
        , PageSelector.view currentPage app.data.pages (\sida -> Route.toString (Route.EjBetygsatt__Sida_ { sida = sida }))
        ]
    }


pages : BackendTask.BackendTask FatalError.FatalError (List RouteParams)
pages =
    BackendTask.Custom.run "getUnratedTitlesPageCount"
        Json.Encode.null
        Json.Decode.int
        |> BackendTask.map (\p -> List.range 1 p |> List.map (\page -> { sida = String.fromInt page }))
        |> BackendTask.allowFatal
