module Chrome exposing (externalLink, view)

import ContentUrls
import Html exposing (Html)
import Html.Attributes
import View exposing (View)


{-| Adds noreferrer and nofollow and opens the link in a new tab
-}
externalLink : String -> String -> Html msg
externalLink href title =
    Html.a [ Html.Attributes.target "_blank", Html.Attributes.rel "noreferrer nofollow", Html.Attributes.href href ] [ Html.text title ]


view : View msg -> { body : List (Html msg), title : String }
view pageView =
    { body =
        [ Html.header []
            [ Html.a [ Html.Attributes.href ContentUrls.homeUrl ]
                [ Html.h1 []
                    [ Html.text "Boklåda.se"
                    ]
                ]
            , Html.a [ Html.Attributes.href ContentUrls.aboutUrl ]
                [ Html.text "Om"
                ]
            ]
        , Html.main_ []
            [ Html.div [ Html.Attributes.class "container" ]
                pageView.body
            ]
        , Html.footer []
            [ Html.span []
                [ Html.text "Skapad med hjälp av "
                , externalLink "https://elm-lang.org/" "Elm"
                , Html.text " och "
                , externalLink "https://elm-pages.com/" "elm-pages"
                ]
            , externalLink "https://github.com/Qluxzz/swedish_books" "Källkod"
            ]
        ]
    , title = "Boklåda.se | " ++ pageView.title
    }
