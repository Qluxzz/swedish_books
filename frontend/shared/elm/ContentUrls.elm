module ContentUrls exposing (aboutUrl, homeUrl, linkBuilders, ratedTitlesUrl, unratedTitlesUrl)

import Book


homeUrl : String
homeUrl =
    "/"


aboutUrl : String
aboutUrl =
    "/om"


ratedTitlesUrl : String -> String
ratedTitlesUrl page =
    "/betygsatt/" ++ page


unratedTitlesUrl : String -> String
unratedTitlesUrl page =
    "/ej-betygsatt/" ++ page


linkBuilders : Book.LinkBuilders
linkBuilders =
    { bookUrl = \slug -> "/bok/" ++ slug
    , authorUrl = \id slug -> "/forfattare/" ++ String.fromInt id ++ "/" ++ slug
    , yearUrl = \year -> "/ar/" ++ String.fromInt year
    }
