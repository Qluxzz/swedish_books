module Shared exposing (Data, Model, Msg, SharedMsg(..), externalLink, template)

import BackendTask exposing (BackendTask)
import Chrome
import Effect exposing (Effect)
import FatalError exposing (FatalError)
import Html exposing (Html)
import Pages.Flags
import Pages.PageUrl exposing (PageUrl)
import SharedTemplate exposing (SharedTemplate)
import UrlPath exposing (UrlPath)
import View exposing (View)


template : SharedTemplate Msg Model Data msg
template =
    { init = init
    , update = update
    , view = view
    , data = data
    , subscriptions = subscriptions
    , onPageChange = Nothing
    }


type alias Msg =
    ()


type alias Data =
    ()


type SharedMsg
    = NoOp


type alias Model =
    ()


init :
    Pages.Flags.Flags
    ->
        Maybe
            { path :
                { path : UrlPath
                , query : Maybe String
                , fragment : Maybe String
                }
            , metadata : route
            , pageUrl : Maybe PageUrl
            }
    -> ( Model, Effect Msg )
init _ _ =
    ( ()
    , Effect.none
    )


update : Msg -> Model -> ( Model, Effect Msg )
update msg model =
    ( (), Effect.none )


subscriptions : UrlPath -> Model -> Sub Msg
subscriptions _ _ =
    Sub.none


data : BackendTask FatalError Data
data =
    BackendTask.succeed ()


externalLink : String -> String -> Html msg
externalLink =
    Chrome.externalLink


view :
    Data
    ->
        { path : UrlPath
        , route : Maybe route
        }
    -> Model
    -> (Msg -> msg)
    -> View msg
    -> { body : List (Html msg), title : String }
view _ _ _ _ pageView =
    Chrome.view pageView
